// Allow self-signed certificates for internal API proxy
process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

const { createServer } = require("https");
const { parse } = require("url");
const next = require("next");
const fs = require("fs");
const path = require("path");
const net = require("net");

const dev = process.env.NODE_ENV !== "production";
const hostname = "0.0.0.0";
const port = 3000;
const LIVEKIT_WS = "ws://localhost:7880";

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

const keyPath = path.join(__dirname, "..", "certs", "key.pem");
const certPath = path.join(__dirname, "..", "certs", "cert.pem");

if (!fs.existsSync(keyPath) || !fs.existsSync(certPath)) {
  console.error("SSL certificate not found. Run: cd ../certs && openssl ...");
  process.exit(1);
}

const httpsOptions = {
  key: fs.readFileSync(keyPath),
  cert: fs.readFileSync(certPath),
};

app.prepare().then(() => {
  const server = createServer(httpsOptions, (req, res) => {
    const parsedUrl = parse(req.url, true);
    handle(req, res, parsedUrl);
  });

  // Proxy WSS → WS for LiveKit (browser HTTPS only allows secure WebSocket)
  server.on("upgrade", (req, socket, head) => {
    if (!req.url || !req.url.startsWith("/livekit-ws")) {
      socket.destroy();
      return;
    }

    // Strip the /livekit-ws prefix so LiveKit receives its expected paths
    const livekitPath = req.url.replace("/livekit-ws", "") || "/";
    const targetUrl = new URL(LIVEKIT_WS);

    const headers = [
      `GET ${livekitPath} HTTP/1.1`,
      `Host: ${targetUrl.host}`,
      "Upgrade: websocket",
      "Connection: Upgrade",
      `Sec-WebSocket-Key: ${req.headers["sec-websocket-key"] || ""}`,
      "Sec-WebSocket-Version: 13",
      "\r\n",
    ].join("\r\n");

    const targetSocket = net.connect(targetUrl.port || 7880, targetUrl.hostname, () => {
      targetSocket.write(headers);
      socket.pipe(targetSocket);
      targetSocket.pipe(socket);
    });

    targetSocket.on("error", () => socket.destroy());
    socket.on("error", () => targetSocket.destroy());
  });

  server.listen(port, hostname, (err) => {
    if (err) throw err;
    console.log(`> Ready on https://${hostname}:${port}`);
    console.log(`> LiveKit WSS proxy: /livekit-ws → ${LIVEKIT_WS}`);
  });
});
