# faster-whisper 本地集成计划书
## SalesCopilot · ASR 模块

> 目标：将 faster-whisper + Silero VAD 集成到现有 FastAPI 后端，实现本地离线实时语音转文字，零 API 费用，中英文混合识别。

---

## 一、现状与目标

| 项目 | 现状 | 目标 |
|---|---|---|
| ASR 方案 | 待定（原计划阿里云） | faster-whisper 本地部署 |
| 转录位置 | 无 | FastAPI 后端（`services/asr/`） |
| 语言支持 | 无 | 中英文自动检测 |
| 费用 | - | 零，完全本地 |
| 隐私 | - | 音频不出本机 |

---

## 二、技术选型依据

### faster-whisper vs 原版 Whisper

| 对比项 | 原版 Whisper | faster-whisper |
|---|---|---|
| 推理速度 | 1x | **4x** |
| 显存占用 | 10GB (large-v3) | **5GB (large-v3)** |
| CPU 支持 | 慢 | int8 量化，**可用 CPU 运行** |
| 中文精度 | 优秀 | 与原版相同 |
| 依赖 | PyTorch | CTranslate2（更轻量） |

### 为什么需要 Silero VAD

Whisper **不支持真正的流式输入**，必须接收完整音频片段才能转录。
VAD（Voice Activity Detection）的作用是：

```
连续麦克风音频流
       ↓
  Silero VAD 逐帧判断
       ↓
  检测到说话 → 开始缓冲
  检测到停顿 → 切出完整句子 → 送给 Whisper
       ↓
    转录结果
```

没有 VAD，Whisper 会在句子中间截断，导致识别错误。

---

## 三、硬件要求

| 配置 | 推荐模型 | 转录延迟 | 说明 |
|---|---|---|---|
| 无 GPU，8GB 内存 | `medium` | 2-4s | 可用，开发测试够用 |
| 无 GPU，16GB 内存 | `large-v3` + int8 | 1.5-3s | 推荐无 GPU 生产配置 |
| GPU T4 16GB | `large-v3` + float16 | 0.8-1.2s | 推荐有 GPU 生产配置 |
| GPU A10 24GB | `large-v3` + float16 | 0.5-0.8s | 最佳配置 |

> 当前项目（开发阶段）：无 GPU → 使用 `medium` 或 `large-v3 int8`

---

## 四、文件结构变更

```
backend/app/services/
└── asr/                        ← 新增目录
    ├── __init__.py             ← 导出入口
    ├── faster_whisper_service.py   ← 模型加载 + 转录核心
    ├── vad_buffer.py           ← Silero VAD 切句缓冲
    └── audio_converter.py      ← PCM / WebM / WAV 格式转换

backend/app/api/
└── ws.py                       ← 修改：接入 ASR 服务

backend/app/workers/
└── transcription.py            ← 修改：离线转录也用 faster-whisper

backend/
└── requirements.txt            ← 新增依赖
```

---

## 五、执行步骤

### Step 1 · 安装依赖

**预计时间：10 分钟**

```bash
cd backend
pip install faster-whisper silero-vad torch torchaudio pydub
```

`requirements.txt` 新增：

```
faster-whisper==1.1.0
torch==2.3.0
torchaudio==2.3.0
pydub==0.25.1
```

> Silero VAD 通过 `torch.hub.load` 自动下载，无需单独 pip install。

---

### Step 2 · 创建 `services/asr/` 目录和三个文件

**预计时间：20 分钟**

#### `faster_whisper_service.py`

```python
# backend/app/services/asr/faster_whisper_service.py
from faster_whisper import WhisperModel
import numpy as np
import os
import threading

class FasterWhisperService:
    """
    faster-whisper 单例服务
    模型只加载一次，所有 WebSocket 连接共享
    """
    _instance = None
    _lock = threading.Lock()

    @classmethod
    def get_instance(cls):
        with cls._lock:
            if not cls._instance:
                cls._instance = cls()
        return cls._instance

    def __init__(self):
        model_size  = os.getenv("WHISPER_MODEL", "medium")
        device      = os.getenv("WHISPER_DEVICE", "cpu")
        compute     = os.getenv("WHISPER_COMPUTE", "int8")

        print(f"⏳ 加载 Whisper [{model_size}] [{device}/{compute}]...")
        self.model = WhisperModel(model_size, device=device, compute_type=compute)
        print("✅ Whisper 加载完成")

        # 汽车销售领域提示词，提升专业词汇识别率
        self.prompt = (
            "汽车销售对话。车型：MONA M03、P7+、G6、G7、G9、GX、X9。"
            "术语：落地价、裸车价、综合优惠、置换补贴、首付、月供、"
            "续航里程、智驾、XNGP、超充、V2L、5D音乐座舱。"
        )

    def transcribe(self, audio: np.ndarray) -> dict:
        """
        输入：float32 numpy 数组，16kHz，单声道
        输出：{"text": str, "language": str, "duration": float}
        """
        segments_iter, info = self.model.transcribe(
            audio,
            language=None,                    # 自动检测中/英文
            beam_size=5,
            vad_filter=True,                  # 内置 VAD 二次过滤静音
            vad_parameters={"min_silence_duration_ms": 300},
            initial_prompt=self.prompt,
            condition_on_previous_text=True,
            word_timestamps=False,            # 实时场景关闭，减少延迟
            no_speech_threshold=0.6,
        )
        text = "".join(s.text for s in segments_iter).strip()
        return {
            "text": text,
            "language": info.language,
            "duration": info.duration,
        }
```

---

#### `vad_buffer.py`

```python
# backend/app/services/asr/vad_buffer.py
import numpy as np
import torch
import threading
from typing import Optional

class SileroVADBuffer:
    """
    每路说话人独立实例
    VAD 模型类级别共享（节省显存）
    """
    _vad_model = None
    _model_lock = threading.Lock()

    @classmethod
    def _get_vad(cls):
        with cls._model_lock:
            if cls._vad_model is None:
                print("⏳ 加载 Silero VAD...")
                cls._vad_model, _ = torch.hub.load(
                    "snakers4/silero-vad", "silero_vad",
                    force_reload=False, verbose=False,
                )
                print("✅ VAD 加载完成")
        return cls._vad_model

    def __init__(
        self,
        sample_rate: int = 16000,
        silence_ms: int = 700,       # 停顿多久触发转录
        min_speech_ms: int = 400,    # 低于此长度丢弃（噪声过滤）
        max_speech_ms: int = 12000,  # 强制切断（防无限缓冲）
        threshold: float = 0.45,     # VAD 灵敏度
    ):
        self.sr            = sample_rate
        self.threshold     = threshold
        self.silence_limit = int(silence_ms * sample_rate / 1000)
        self.min_samples   = int(min_speech_ms * sample_rate / 1000)
        self.max_samples   = int(max_speech_ms * sample_rate / 1000)
        self._vad          = self._get_vad()
        self._buffer: list[float] = []
        self._silence_count = 0
        self._is_speaking   = False

    def push(self, chunk: np.ndarray) -> tuple[Optional[np.ndarray], float]:
        """
        推入一帧音频
        返回 (完整句子 or None, VAD 概率)
        """
        tensor = torch.from_numpy(chunk.astype(np.float32))
        with torch.no_grad():
            prob = self._vad(tensor, self.sr).item()

        is_speech = prob > self.threshold

        if is_speech:
            self._buffer.extend(chunk.tolist())
            self._silence_count = 0
            self._is_speaking = True
        elif self._is_speaking:
            self._buffer.extend(chunk.tolist())
            self._silence_count += len(chunk)
            if (self._silence_count >= self.silence_limit or
                    len(self._buffer) >= self.max_samples):
                audio = np.array(self._buffer, dtype=np.float32)
                self._reset()
                if len(audio) >= self.min_samples:
                    return audio, prob

        return None, prob

    def _reset(self):
        self._buffer.clear()
        self._silence_count = 0
        self._is_speaking = False
```

---

#### `audio_converter.py`

```python
# backend/app/services/asr/audio_converter.py
import numpy as np
import io
from pydub import AudioSegment

def pcm_to_numpy(raw: bytes) -> np.ndarray:
    """Int16 PCM bytes → float32 numpy（Whisper 标准输入）"""
    return np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0

def numpy_to_pcm(audio: np.ndarray) -> bytes:
    """float32 numpy → Int16 PCM bytes"""
    return (audio * 32768).clip(-32768, 32767).astype(np.int16).tobytes()

def webm_to_numpy(webm_bytes: bytes, target_sr: int = 16000) -> np.ndarray:
    """WebM/Opus → float32 numpy（处理浏览器 MediaRecorder 输出）"""
    seg = AudioSegment.from_file(io.BytesIO(webm_bytes), format="webm")
    seg = seg.set_channels(1).set_frame_rate(target_sr)
    raw = np.array(seg.get_array_of_samples(), dtype=np.int16)
    return raw.astype(np.float32) / 32768.0
```

---

#### `__init__.py`

```python
# backend/app/services/asr/__init__.py
from .faster_whisper_service import FasterWhisperService
from .vad_buffer import SileroVADBuffer
from .audio_converter import pcm_to_numpy, webm_to_numpy

__all__ = [
    "FasterWhisperService",
    "SileroVADBuffer",
    "pcm_to_numpy",
    "webm_to_numpy",
]
```

---

### Step 3 · 修改 `api/ws.py` 接入 ASR

**预计时间：30 分钟**

在现有 WebSocket 处理函数中，新增音频接收和转录逻辑：

```python
# backend/app/api/ws.py（在现有代码中新增以下部分）
from app.services.asr import FasterWhisperService, SileroVADBuffer, pcm_to_numpy
import asyncio

# WebSocket 消息类型约定：
# 前端发送 {"type": "audio", "speaker": "sales"|"customer", "data": <bytes>}
# 后端返回 {"type": "vad", "is_speech": bool, "prob": float}
# 后端返回 {"type": "transcript", "speaker": str, "text": str, "language": str}

@router.websocket("/ws/session/{session_id}")
async def session_ws(websocket: WebSocket, session_id: str):
    await websocket.accept()

    whisper  = FasterWhisperService.get_instance()
    vad_map  = {
        "sales":    SileroVADBuffer(silence_ms=700, min_speech_ms=400),
        "customer": SileroVADBuffer(silence_ms=700, min_speech_ms=400),
    }
    loop = asyncio.get_event_loop()

    try:
        while True:
            msg = await websocket.receive()

            # 文本消息（控制指令、心跳等，保持原有逻辑）
            if "text" in msg:
                await handle_text_message(websocket, session_id, msg["text"])
                continue

            # 二进制音频消息
            if "bytes" in msg:
                # 协议：前 1 字节为 speaker 标识（0=sales, 1=customer）
                raw   = msg["bytes"]
                flag  = raw[0]
                speaker = "sales" if flag == 0 else "customer"
                pcm   = raw[1:]

                chunk = pcm_to_numpy(pcm)
                audio, prob = vad_map[speaker].push(chunk)

                # 实时推送 VAD 状态（前端麦克风波形动画）
                await websocket.send_json({
                    "type": "vad",
                    "speaker": speaker,
                    "is_speech": prob > 0.45,
                    "prob": round(prob, 2),
                })

                # 有完整句子 → 转录
                if audio is not None:
                    result = await loop.run_in_executor(
                        None, whisper.transcribe, audio
                    )
                    if result["text"]:
                        await websocket.send_json({
                            "type": "transcript",
                            "session_id": session_id,
                            "speaker": speaker,
                            "text": result["text"],
                            "language": result["language"],
                            "is_final": True,
                        })
                        # 触发 AI 分析 pipeline
                        asyncio.create_task(
                            run_ai_pipeline(session_id, speaker, result["text"], websocket)
                        )

    except WebSocketDisconnect:
        pass
```

---

### Step 4 · 修改 `workers/transcription.py`

**预计时间：15 分钟**

会后离线转录也统一使用 faster-whisper：

```python
# backend/app/workers/transcription.py
from app.services.asr import FasterWhisperService, webm_to_numpy
from celery import shared_task

@shared_task
def transcribe_recording(session_id: str, file_path: str):
    """
    会话结束后，对完整录音文件做离线转录
    质量优先，不限速度
    """
    whisper = FasterWhisperService.get_instance()

    with open(file_path, "rb") as f:
        audio = webm_to_numpy(f.read())

    result = whisper.transcribe(audio)

    # 存入 full_transcripts 表
    save_full_transcript(session_id, result["text"])
```

---

### Step 5 · 前端音频采集

**预计时间：40 分钟**

#### `public/audio-processor.worklet.js`（新增文件）

```javascript
// frontend/public/audio-processor.worklet.js
class AudioProcessor extends AudioWorkletProcessor {
  process(inputs) {
    const input = inputs[0][0];
    if (input) {
      // Float32 → Int16 PCM
      const pcm = new Int16Array(input.length);
      for (let i = 0; i < input.length; i++) {
        pcm[i] = Math.max(-32768, Math.min(32767, input[i] * 32768));
      }
      this.port.postMessage(pcm.buffer, [pcm.buffer]);
    }
    return true;
  }
}
registerProcessor("audio-processor", AudioProcessor);
```

#### `hooks/useASR.ts`（新增 Hook）

```typescript
// frontend/src/hooks/useASR.ts
import { useRef, useCallback, useState } from "react";

interface ASROptions {
  sessionId: string;
  speaker: "sales" | "customer";
  onTranscript: (text: string, speaker: string, language: string) => void;
  onVAD?: (isSpeech: boolean, prob: number) => void;
}

export function useASR({ sessionId, speaker, onTranscript, onVAD }: ASROptions) {
  const wsRef      = useRef<WebSocket | null>(null);
  const workletRef = useRef<AudioWorkletNode | null>(null);
  const ctxRef     = useRef<AudioContext | null>(null);
  const [isRecording, setIsRecording] = useState(false);

  const speakerFlag = speaker === "sales" ? 0 : 1;

  const start = useCallback(async () => {
    // 1. 连接后端 WebSocket（复用现有 session WebSocket 或单独连接）
    const ws = new WebSocket(
      `${process.env.NEXT_PUBLIC_WS_URL}/ws/session/${sessionId}`
    );
    ws.binaryType = "arraybuffer";
    ws.onmessage  = (e) => {
      const msg = JSON.parse(e.data);
      if (msg.type === "transcript" && msg.is_final) {
        onTranscript(msg.text, msg.speaker, msg.language);
      }
      if (msg.type === "vad") {
        onVAD?.(msg.is_speech, msg.prob);
      }
    };
    wsRef.current = ws;

    // 2. 获取麦克风权限
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        sampleRate: 16000,
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
      },
    });

    // 3. AudioWorklet 采集 PCM
    const ctx = new AudioContext({ sampleRate: 16000 });
    await ctx.audioWorklet.addModule("/audio-processor.worklet.js");
    const source  = ctx.createMediaStreamSource(stream);
    const worklet = new AudioWorkletNode(ctx, "audio-processor");
    worklet.port.onmessage = (e) => {
      if (ws.readyState !== WebSocket.OPEN) return;
      // 拼接 speaker 标志位（1字节）+ PCM 数据
      const pcm    = new Uint8Array(e.data);
      const packet = new Uint8Array(1 + pcm.byteLength);
      packet[0]    = speakerFlag;
      packet.set(pcm, 1);
      ws.send(packet.buffer);
    };
    source.connect(worklet);
    ctxRef.current   = ctx;
    workletRef.current = worklet;
    setIsRecording(true);
  }, [sessionId, speaker, speakerFlag, onTranscript, onVAD]);

  const stop = useCallback(() => {
    workletRef.current?.disconnect();
    ctxRef.current?.close();
    wsRef.current?.close();
    setIsRecording(false);
  }, []);

  return { isRecording, start, stop };
}
```

---

### Step 6 · 环境变量配置

**预计时间：5 分钟**

在 `docker/.env.example` 新增：

```bash
# ===== ASR 配置（faster-whisper 本地）=====

# 模型大小：tiny / base / small / medium / large-v3
# 无 GPU 推荐 medium，有 GPU 推荐 large-v3
WHISPER_MODEL=medium

# 运行设备：cpu / cuda
WHISPER_DEVICE=cpu

# 量化精度：int8（CPU 推荐）/ float16（GPU 推荐）/ float32
WHISPER_COMPUTE=int8
```

---

### Step 7 · Docker 配置更新

**预计时间：10 分钟**

`docker/docker-compose.yml` 后端服务新增环境变量透传：

```yaml
# docker/docker-compose.yml
services:
  backend:
    environment:
      - WHISPER_MODEL=${WHISPER_MODEL:-medium}
      - WHISPER_DEVICE=${WHISPER_DEVICE:-cpu}
      - WHISPER_COMPUTE=${WHISPER_COMPUTE:-int8}
    volumes:
      # 模型缓存持久化，避免每次重启重新下载（~1.5GB）
      - whisper_cache:/root/.cache/huggingface
      - whisper_cache:/root/.cache/ctranslate2

  celery-worker:
    environment:
      - WHISPER_MODEL=${WHISPER_MODEL:-medium}
      - WHISPER_DEVICE=${WHISPER_DEVICE:-cpu}
      - WHISPER_COMPUTE=${WHISPER_COMPUTE:-int8}
    volumes:
      - whisper_cache:/root/.cache/huggingface
      - whisper_cache:/root/.cache/ctranslate2

volumes:
  whisper_cache:  # 新增，模型持久化缓存
```

---

## 六、验证测试

每步完成后运行对应测试：

```python
# backend/tests/test_asr.py
import numpy as np
from app.services.asr import FasterWhisperService, SileroVADBuffer

def test_whisper_loads():
    """模型能正常加载"""
    svc = FasterWhisperService.get_instance()
    assert svc.model is not None

def test_transcribe_silence():
    """纯静音不返回文字"""
    svc   = FasterWhisperService.get_instance()
    audio = np.zeros(16000, dtype=np.float32)
    result = svc.transcribe(audio)
    assert result["text"] == ""

def test_vad_buffer():
    """VAD 缓冲正常工作"""
    buf = SileroVADBuffer()
    # 推入 1 秒静音，不应触发转录
    chunk = np.zeros(512, dtype=np.float32)
    for _ in range(31):  # 31 * 512 = 15872 samples ≈ 1s
        result, prob = buf.push(chunk)
        assert result is None
```

运行：

```bash
cd backend
pytest tests/test_asr.py -v
```

---

## 七、时间计划

| 步骤 | 内容 | 预计时间 | 负责文件 |
|---|---|---|---|
| Step 1 | 安装依赖 | 10 分钟 | `requirements.txt` |
| Step 2 | 创建 ASR 服务模块 | 20 分钟 | `services/asr/` |
| Step 3 | 修改 WebSocket 端点 | 30 分钟 | `api/ws.py` |
| Step 4 | 修改离线转录任务 | 15 分钟 | `workers/transcription.py` |
| Step 5 | 前端音频采集 Hook | 40 分钟 | `hooks/useASR.ts` |
| Step 6 | 环境变量配置 | 5 分钟 | `docker/.env` |
| Step 7 | Docker 配置更新 | 10 分钟 | `docker-compose.yml` |
| 验证 | 运行测试 | 15 分钟 | `tests/test_asr.py` |
| **合计** | | **~2.5 小时** | |

---

## 八、注意事项

**首次启动：** faster-whisper 会自动下载模型文件（medium ≈ 1.5GB，large-v3 ≈ 3GB），需要网络。下载一次后 Docker Volume 持久化，重启不再下载。

**CPU 并发：** CPU 模式下，Whisper 转录会短暂占满 CPU。`run_in_executor` 已将其放入线程池，不会阻塞 WebSocket 事件循环，但并发会话多时建议升配或换 GPU。

**VAD 灵敏度调节：** 噪声环境下可将 `threshold` 从 `0.45` 调高到 `0.6`，安静环境可调低到 `0.35`。

**模型选择建议：**
- 本地开发 → `medium`（平衡速度与精度）
- 生产 CPU 服务器 → `large-v3` + `int8`
- 生产 GPU 服务器 → `large-v3` + `float16`

---

*文档版本：v1.0 · 2026-05-27*
