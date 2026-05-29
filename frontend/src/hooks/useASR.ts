"use client";

import { useRef, useCallback, useState } from "react";

interface ASROptions {
  sessionId: string;
  speaker: "sales" | "customer";
  onTranscript: (text: string, speaker: string, language: string) => void;
  onVAD?: (isSpeech: boolean, prob: number) => void;
  onStatus?: (status: string, speaker: string) => void;
}

export function useASR({ sessionId, speaker, onTranscript, onVAD, onStatus }: ASROptions) {
  const wsRef = useRef<WebSocket | null>(null);
  const workletRef = useRef<AudioWorkletNode | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const pausedRef = useRef(false);

  // Refs so start() always reads latest values, even when called from stale closures
  const sessionIdRef = useRef(sessionId);
  sessionIdRef.current = sessionId;
  const onTranscriptRef = useRef(onTranscript);
  onTranscriptRef.current = onTranscript;
  const onVADRef = useRef(onVAD);
  onVADRef.current = onVAD;
  const onStatusRef = useRef(onStatus);
  onStatusRef.current = onStatus;

  const speakerFlag = speaker === "sales" ? 0 : 1;

  const start = useCallback(async () => {
    const currentSessionId = sessionIdRef.current;
    if (!currentSessionId) {
      console.error("[ASR] Cannot start: no sessionId");
      onStatusRef.current?.("error", speaker);
      return;
    }

    const token = localStorage.getItem("access_token") || "guest";
    const protocol = typeof window !== "undefined" && window.location.protocol === "https:" ? "wss:" : "ws:";
    const isDev = typeof window !== "undefined" && window.location.port === "3000";
    const wsHost = isDev
      ? `${window.location.hostname}:8000`
      : window.location.host;
    const wsUrl = `${protocol}//${wsHost}/ws/session/${currentSessionId}?token=${encodeURIComponent(token)}&role=${speaker}`;

    console.log("[ASR] Connecting:", wsUrl);
    const ws = new WebSocket(wsUrl);
    ws.binaryType = "arraybuffer";

    const pingTimer = setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "ping" }));
      }
    }, 15000);

    ws.onopen = () => {
      console.log("[ASR] WebSocket open, starting microphone...");
      initMicrophone(ws);
    };

    ws.onerror = (e) => {
      console.error("[ASR] WebSocket error:", e);
      onStatusRef.current?.("error", speaker);
    };

    ws.onclose = (e) => {
      clearInterval(pingTimer);
      console.log("[ASR] WebSocket closed:", e.code, e.reason);
      setIsRecording(false);
      onStatusRef.current?.("idle", speaker);
    };

    ws.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data);
        console.log("[ASR] WS recv:", msg.type, msg.speaker || "", msg.text || "");
        if (msg.type === "transcript") {
          onTranscriptRef.current(msg.text, msg.speaker, msg.language);
        }
        if (msg.type === "vad" && onVADRef.current) {
          onVADRef.current(msg.is_speech, msg.prob);
        }
        if (msg.type === "asr_status" && onStatusRef.current) {
          onStatusRef.current(msg.status, msg.speaker);
        }
      } catch {
        // binary message, ignore
      }
    };
    wsRef.current = ws;

    async function initMicrophone(ws: WebSocket) {
      try {
        console.log("[ASR] Requesting microphone...");
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            sampleRate: 16000,
            channelCount: 1,
            echoCancellation: true,
            noiseSuppression: true,
          },
        });
        console.log("[ASR] Microphone acquired");

        const ctx = new AudioContext({ sampleRate: 16000 });
        await ctx.audioWorklet.addModule("/audio-processor.worklet.js");
        console.log("[ASR] AudioWorklet module loaded");

        const source = ctx.createMediaStreamSource(stream);
        const worklet = new AudioWorkletNode(ctx, "audio-processor");

        worklet.port.onmessage = (e) => {
          if (ws.readyState !== WebSocket.OPEN) return;
          if (pausedRef.current) return; // skip when muted
          const pcm = new Uint8Array(e.data);
          const sampleCount = pcm.byteLength / 2;
          console.log(`[ASR] chunk: ${pcm.byteLength} bytes (${sampleCount} samples Int16 PCM @16kHz)`);
          const packet = new Uint8Array(1 + pcm.byteLength);
          packet[0] = speakerFlag;
          packet.set(pcm, 1);
          ws.send(packet.buffer);
        };

        source.connect(worklet);
        ctxRef.current = ctx;
        workletRef.current = worklet;
        setIsRecording(true);
        console.log("[ASR] Recording started");
      } catch (err) {
        console.error("[ASR] Microphone init failed:", err);
        onStatusRef.current?.("error", speaker);
      }
    }
  }, [speaker, speakerFlag]);

  const stop = useCallback(() => {
    console.log("[ASR] Stopping...");
    if (wsRef.current) {
      wsRef.current.onclose = null; // prevent re-entrant cleanup
      wsRef.current.close();
    }
    workletRef.current?.disconnect();
    ctxRef.current?.close();
    setIsRecording(false);
  }, []);

  const setPaused = useCallback((paused: boolean) => {
    pausedRef.current = paused;
    console.log("[ASR] Paused:", paused);
  }, []);

  return { isRecording, start, stop, setPaused };
}
