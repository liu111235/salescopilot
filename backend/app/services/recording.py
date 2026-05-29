import os
import wave
from datetime import datetime, timezone


class AudioRecorder:
    """Per-session audio buffer. Accumulates PCM frames from WebSocket,
    writes mono WAV files on flush (one per speaker)."""

    def __init__(self, session_id: str, recording_dir: str):
        self.session_id = session_id
        self.recording_dir = recording_dir
        self.sales_buffer = bytearray()
        self.customer_buffer = bytearray()
        self.sample_rate = 16000
        self.sample_width = 2
        self.channels = 1

    def feed(self, speaker: str, pcm_bytes: bytes):
        if speaker == "sales":
            self.sales_buffer.extend(pcm_bytes)
        else:
            self.customer_buffer.extend(pcm_bytes)
        # Log every ~1 second of audio (16000 samples/sec * 2 bytes = 32000 bytes/sec)
        total = len(self.sales_buffer) + len(self.customer_buffer)
        if total % 32000 < len(pcm_bytes):
            print(f"[Recording] Buffer status: sales={len(self.sales_buffer)} customer={len(self.customer_buffer)} bytes")

    def flush(self) -> dict[str, str]:
        """Write WAV files, return {speaker: filepath}."""
        os.makedirs(self.recording_dir, exist_ok=True)
        ts = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
        paths = {}
        for speaker, buf in [("sales", self.sales_buffer), ("customer", self.customer_buffer)]:
            if len(buf) == 0:
                continue
            filename = f"{self.session_id}_{speaker}_{ts}.wav"
            filepath = os.path.join(self.recording_dir, filename)
            with wave.open(filepath, "wb") as wf:
                wf.setnchannels(self.channels)
                wf.setsampwidth(self.sample_width)
                wf.setframerate(self.sample_rate)
                wf.writeframes(bytes(buf))
            paths[speaker] = filepath
            print(f"[Recording] Saved {speaker}: {filepath} ({len(buf)} bytes)")
        return paths
