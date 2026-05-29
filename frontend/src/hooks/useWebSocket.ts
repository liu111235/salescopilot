"use client";

import { useRef, useEffect, useCallback, useState } from "react";
import { SessionWebSocket } from "@/lib/ws";

export function useSessionWebSocket(sessionId: string | null, role: "sales" | "customer" = "sales") {
  const wsRef = useRef<SessionWebSocket | null>(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!sessionId) return;

    const token = typeof window !== "undefined" ? localStorage.getItem("auth_token") || "guest" : "guest";
    console.log("[useWebSocket] Creating WebSocket", { sessionId, role, hasToken: !!token });
    const ws = new SessionWebSocket(sessionId, token, role);
    wsRef.current = ws;
    ws.connect();

    const unsub1 = ws.on("connected", () => {
      console.log("[useWebSocket] connected event");
      setConnected(true);
    });
    const unsub2 = ws.on("disconnected", (data: unknown) => {
      console.log("[useWebSocket] disconnected event", data);
      setConnected(false);
    });

    return () => {
      console.log("[useWebSocket] cleanup, disconnecting");
      unsub1();
      unsub2();
      ws.disconnect();
      wsRef.current = null;
    };
  }, [sessionId, role]);

  const sendTranscript = useCallback((text: string, speaker: string = "customer", confidence: number = 0.9) => {
    wsRef.current?.send("transcript", { text, speaker, confidence });
  }, []);

  const endSession = useCallback(() => {
    wsRef.current?.send("end_session");
  }, []);

  const on = useCallback((type: string, handler: (data: unknown) => void) => {
    return wsRef.current?.on(type, handler);
  }, []);

  const send = useCallback((type: string, data: Record<string, unknown> = {}) => {
    return wsRef.current?.send(type, data) ?? false;
  }, []);

  return { sendTranscript, endSession, on, connected, send };
}
