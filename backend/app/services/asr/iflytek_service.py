"""
讯飞语音听写（流式版）v2 WebSocket 服务。

Endpoint:  wss://iat-api.xfyun.cn/v2/iat
Auth:      HMAC-SHA256 signature passed as URL query param
Audio:     base64-encoded PCM inside JSON text frames
Results:   JSON text frames received over the same socket

Docs: https://www.xfyun.cn/doc/asr/voicedictation/API.html
"""

import asyncio
import base64
import hashlib
import hmac
import json
import os
import ssl
from datetime import datetime
from typing import Optional
from urllib.parse import urlencode

import websockets


HOST = "iat-api.xfyun.cn"
HOST_URL = f"wss://{HOST}/v2/iat"
IAT_PATH = "/v2/iat"

# iFlytek recommends 40ms chunks (1280 bytes @16kHz Int16)
CHUNK_BYTES = 1280


def _get_credentials():
    return (
        os.getenv("IFLYTEK_ASR_APP_ID") or os.getenv("SPARK_APP_ID", ""),
        os.getenv("IFLYTEK_ASR_API_KEY") or os.getenv("SPARK_API_KEY", ""),
        os.getenv("IFLYTEK_ASR_API_SECRET") or os.getenv("SPARK_API_SECRET", ""),
    )


def _build_auth_url() -> str:
    """HMAC-SHA256 签名."""
    _, api_key, api_secret = _get_credentials()
    now = datetime.utcnow()
    date_str = now.strftime("%a, %d %b %Y %H:%M:%S GMT")

    signature_origin = (
        f"host: {HOST}\n"
        f"date: {date_str}\n"
        f"GET {IAT_PATH} HTTP/1.1"
    )
    signature_sha = hmac.new(
        api_secret.encode("utf-8"),
        signature_origin.encode("utf-8"),
        digestmod=hashlib.sha256,
    ).digest()
    signature = base64.b64encode(signature_sha).decode("utf-8")

    authorization_origin = (
        f'api_key="{api_key}", '
        f'algorithm="hmac-sha256", '
        f'headers="host date request-line", '
        f'signature="{signature}"'
    )
    authorization = base64.b64encode(
        authorization_origin.encode("utf-8")
    ).decode("utf-8")

    params = {
        "authorization": authorization,
        "date": date_str,
        "host": HOST,
    }
    return f"{HOST_URL}?{urlencode(params)}"


def _parse_result(message: str) -> tuple[str, bool]:
    """Parse iFlytek JSON response → (text, is_final)."""
    try:
        data = json.loads(message)
    except json.JSONDecodeError:
        return "", False

    code = data.get("code", -1)
    if code != 0:
        print(f"[iFlytek] Error code={code} message={data.get('message', '')}")
        return "", False  # Don't treat errors as final

    result = data.get("data", {}).get("result", {})
    ws_list = result.get("ws", [])
    text = ""
    for item in ws_list:
        for cw in item.get("cw", []):
            text += cw.get("w", "")

    is_final = result.get("ls", False)
    return text, is_final


class IFlytekASRConnection:
    """Per-speaker connection to iFlytek v2 ASR.

    Buffers incoming PCM to ~1280 bytes (40ms), sends as JSON frames.
    Auto-reconnects on demand. Sends keep-alive frames to prevent server timeout.
    """

    def __init__(self, app_id: str, on_text: callable):
        self._app_id = app_id
        self._on_text = on_text
        self._ws: Optional[websockets.WebSocketClientProtocol] = None
        self._speaker = ""
        self._acc = bytearray()
        self._started = False
        self._task: Optional[asyncio.Task] = None
        self._alive = False
        self._reconnecting = False
        self._last_send_time = 0.0
        self._keepalive_task: Optional[asyncio.Task] = None

    @property
    def speaker(self) -> str:
        return self._speaker

    @speaker.setter
    def speaker(self, value: str):
        self._speaker = value

    def is_alive(self) -> bool:
        return self._alive

    # ------------------------------------------------------------------
    # Public API
    # ------------------------------------------------------------------

    async def connect(self) -> bool:
        """Open WebSocket to iFlytek."""
        self._alive = False
        url = _build_auth_url()
        ssl_context = ssl.create_default_context()
        try:
            self._ws = await websockets.connect(
                url, ssl=ssl_context, ping_interval=None, close_timeout=3,
            )
        except Exception as e:
            print(f"[iFlytek] Connect failed: {e}")
            return False

        print(f"[iFlytek] Connected for speaker={self._speaker}")
        self._task = asyncio.create_task(self._receive_loop())
        self._keepalive_task = asyncio.create_task(self._keepalive_loop())
        self._alive = True
        self._started = False
        self._acc.clear()
        self._last_send_time = asyncio.get_event_loop().time()
        return True

    async def send_audio(self, pcm: bytes) -> None:
        """Buffer PCM bytes. Sends first frame immediately to prevent server timeout,
        then sends every 1280 bytes (40ms) thereafter."""
        if not self._alive:
            await self._reconnect()
            if not self._alive:
                return

        if not self._ws:
            return

        self._acc.extend(pcm)

        # Send first frame immediately with whatever audio we have
        # to prevent iFlytek server-side "read msg timeout"
        if not self._started:
            buf = bytes(self._acc)
            self._acc.clear()
            await self._send_frame(buf, first=True)
            self._started = True
            return

        if len(self._acc) < CHUNK_BYTES:
            return

        buf = bytes(self._acc[:CHUNK_BYTES])
        del self._acc[:CHUNK_BYTES]
        await self._send_frame(buf, first=False)

    async def flush(self) -> None:
        """Send any buffered audio, then send end-of-stream and wait for final results."""
        if self._ws:
            # Send remaining audio
            if len(self._acc) > 0:
                buf = bytes(self._acc)
                self._acc.clear()
                await self._send_frame(buf, first=not self._started)
                self._started = True

            # End-of-stream — tells iFlytek to finalize the current utterance
            frame = {
                "data": {
                    "status": 2,
                    "format": "audio/L16;rate=16000",
                    "encoding": "raw",
                    "audio": "",
                }
            }
            try:
                await self._ws.send(json.dumps(frame))
                # Wait up to 3s for iFlytek to return final results
                await asyncio.sleep(3.0)
            except Exception:
                pass

    async def close(self) -> None:
        """Shut down."""
        self._alive = False
        if self._keepalive_task:
            self._keepalive_task.cancel()
            self._keepalive_task = None
        if self._task:
            self._task.cancel()
            self._task = None
        if self._ws:
            try:
                await self._ws.close()
            except Exception:
                pass
            self._ws = None
        self._acc.clear()
        self._started = False

    # ------------------------------------------------------------------
    # Internal
    # ------------------------------------------------------------------

    async def _reconnect(self) -> None:
        """Close and reopen the WebSocket."""
        if self._reconnecting:
            return
        self._reconnecting = True
        try:
            if self._keepalive_task:
                self._keepalive_task.cancel()
                self._keepalive_task = None
            if self._task:
                self._task.cancel()
                try:
                    await self._task
                except (asyncio.CancelledError, Exception):
                    pass
                self._task = None
            if self._ws:
                try:
                    await self._ws.close()
                except Exception:
                    pass
                self._ws = None

            self._alive = False
            self._started = False
            self._acc.clear()
            await asyncio.sleep(1.0)

            url = _build_auth_url()
            ssl_context = ssl.create_default_context()
            try:
                self._ws = await websockets.connect(
                    url, ssl=ssl_context, ping_interval=None, close_timeout=3,
                )
                print(f"[iFlytek] Reconnected for speaker={self._speaker}")
                self._task = asyncio.create_task(self._receive_loop())
                self._keepalive_task = asyncio.create_task(self._keepalive_loop())
                self._alive = True
                self._last_send_time = asyncio.get_event_loop().time()
            except Exception as e:
                print(f"[iFlytek] Reconnect failed: {e}")
        finally:
            self._reconnecting = False

    async def _send_frame(self, buf: bytes, first: bool) -> None:
        """Send one JSON audio frame."""
        audio_b64 = base64.b64encode(buf).decode("utf-8")

        if first:
            frame = {
                "common": {"app_id": self._app_id},
                "business": {
                    "language": "zh_cn",
                    "domain": "iat",
                    "accent": "mandarin",
                    "vad_eos": 3000,     # Allow 3s silence before auto-end
                    "dwa": "wpgs",
                    "ptt": 0,
                },
                "data": {
                    "status": 0,
                    "format": "audio/L16;rate=16000",
                    "encoding": "raw",
                    "audio": audio_b64,
                },
            }
        else:
            frame = {
                "data": {
                    "status": 1,
                    "format": "audio/L16;rate=16000",
                    "encoding": "raw",
                    "audio": audio_b64,
                },
            }

        try:
            await self._ws.send(json.dumps(frame))
            self._last_send_time = asyncio.get_event_loop().time()
        except Exception as e:
            print(f"[iFlytek] Send failed for {self._speaker}: {e}")
            self._alive = False
            self._ws = None

    async def _receive_loop(self) -> None:
        """Receive and parse transcription results."""
        try:
            async for message in self._ws:
                text, is_final = _parse_result(message)
                if text:
                    result = self._on_text(self._speaker, text, is_final)
                    if asyncio.iscoroutine(result):
                        await result
        except asyncio.CancelledError:
            pass
        except Exception as e:
            print(f"[iFlytek] Receive error for {self._speaker}: {e}")
        finally:
            self._alive = False
            self._ws = None
            print(f"[iFlytek] Connection closed for speaker={self._speaker}")

    async def _keepalive_loop(self) -> None:
        """Send empty status frame every 8s to prevent server-side read timeout."""
        try:
            while self._alive:
                await asyncio.sleep(8)
                if not self._alive or not self._ws:
                    continue
                elapsed = asyncio.get_event_loop().time() - self._last_send_time
                if elapsed > 7 and self._started:
                    keepalive = json.dumps({
                        "data": {
                            "status": 1,
                            "format": "audio/L16;rate=16000",
                            "encoding": "raw",
                            "audio": "",
                        }
                    })
                    await self._ws.send(keepalive)
                    self._last_send_time = asyncio.get_event_loop().time()
        except asyncio.CancelledError:
            pass
        except Exception as e:
            print(f"[iFlytek] Keepalive error for {self._speaker}: {e}")
