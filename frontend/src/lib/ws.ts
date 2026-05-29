type MessageHandler = (data: unknown) => void;

export class SessionWebSocket {
  private ws: WebSocket | null = null;
  private handlers = new Map<string, Set<MessageHandler>>();
  private reconnectAttempts = 0;
  private maxReconnect = 10;
  private url: string;
  private pingInterval: ReturnType<typeof setInterval> | null = null;

  constructor(sessionId: string, token: string, role: "sales" | "customer" = "sales") {
    const isDevFrontend = typeof window !== "undefined" && window.location.port === "3000";
    const pageHost = typeof window !== "undefined" ? window.location.host : "localhost:3000";
    // Mobile or HTTPS page → use WSS/HTTPS for camera access
    const useHTTPS = typeof window !== "undefined" && (
      window.location.protocol === "https:" ||
      /Mobi|Android|iPhone/i.test(navigator.userAgent)
    );
    const protocol = useHTTPS ? "wss:" : "ws:";
    const wsHost = isDevFrontend
      ? `${typeof window !== "undefined" ? window.location.hostname : "localhost"}:8000`
      : useHTTPS ? pageHost.replace(/:8080$/, ":8443") : pageHost;
    this.url = `${protocol}//${wsHost}/ws/session/${sessionId}?token=${encodeURIComponent(token)}&role=${role}`;
  }

  connect() {
    if (this.ws?.readyState === WebSocket.OPEN) return;

    this.ws = new WebSocket(this.url);

    this.ws.onopen = () => {
      this.reconnectAttempts = 0;
      this.startPing();
      this.emit("connected", {});
    };

    this.ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        this.emit(msg.type, msg.data);
        this.emit("*", msg);
      } catch {
        // ignore invalid JSON
      }
    };

    this.ws.onclose = (event) => {
      this.stopPing();
      this.emit("disconnected", { code: event.code, reason: event.reason });

      if (event.code !== 4001 && this.reconnectAttempts < this.maxReconnect) {
        const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 30000);
        this.reconnectAttempts++;
        setTimeout(() => this.connect(), delay);
      }
    };

    this.ws.onerror = () => {
      // onclose will fire next
    };
  }

  disconnect() {
    this.maxReconnect = 0;
    this.stopPing();
    this.ws?.close();
    this.ws = null;
  }

  send(type: string, data: Record<string, unknown> = {}): boolean {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type, ...data }));
      return true;
    }
    console.warn(`[WS] Cannot send "${type}": not connected (readyState=${this.ws?.readyState ?? "null"})`);
    return false;
  }

  isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  on(type: string, handler: MessageHandler) {
    if (!this.handlers.has(type)) {
      this.handlers.set(type, new Set());
    }
    this.handlers.get(type)!.add(handler);
    return () => this.handlers.get(type)?.delete(handler);
  }

  private emit(type: string, data: unknown) {
    this.handlers.get(type)?.forEach((h) => h(data));
    this.handlers.get("*")?.forEach((h) => h({ type, data }));
  }

  private startPing() {
    this.pingInterval = setInterval(() => this.send("ping"), 15000);
  }

  private stopPing() {
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
  }
}
