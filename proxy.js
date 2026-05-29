// LAN TCP relay — 将外部 IP 端口转发到本地 Docker
// WSL2 端口转发在虚拟适配器上不可靠，Node.js 原生 Socket 可以
const net = require("net");
const os = require("os");

function getExternalIPs() {
  const ifaces = os.networkInterfaces();
  const ips = [];
  for (const [name, addrs] of Object.entries(ifaces)) {
    for (const addr of addrs) {
      if (addr.family === "IPv4" && !addr.internal) {
        ips.push(addr.address);
      }
    }
  }
  return ips;
}

const UPSTREAM = "127.0.0.1";

// 用非标准端口避免和 Docker WSL2 端口转发冲突
const RELAYS = [
  { port: 8080, upstream: 80,   label: "HTTP → Nginx" },
  { port: 8443, upstream: 443,  label: "HTTPS → Nginx" },
];

function createRelay(ip, port, upstream, label) {
  const server = net.createServer((client) => {
    const backend = net.connect(upstream, UPSTREAM);
    client.pipe(backend);
    backend.pipe(client);
    client.on("error", () => backend.destroy());
    backend.on("error", () => client.destroy());
    backend.on("close", () => client.destroy());
    client.on("close", () => backend.destroy());
  });

  server.on("error", (err) => {
    console.error(`[relay] ${ip}:${port} ERROR:`, err.message);
    setTimeout(() => {
      console.log(`[relay] Retrying ${ip}:${port}...`);
      server.close();
      createRelay(ip, port, upstream, label);
    }, 5000);
  });

  server.listen(port, ip, () => {
    console.log(`[relay] ${ip}:${port} → ${UPSTREAM}:${upstream}  [${label}]`);
  });

  return server;
}

const ips = getExternalIPs();
console.log("[relay] External IPs:", ips.join(", "));
console.log("[relay] Starting relays...");

ips.forEach((ip) => {
  RELAYS.forEach(({ port, upstream, label }) => {
    createRelay(ip, port, upstream, label);
  });
});

setInterval(() => {
  const current = getExternalIPs();
  const currentStr = current.sort().join(",");
  const oldStr = ips.sort().join(",");
  if (currentStr !== oldStr) {
    console.log("[relay] Network changed, restart proxy.js to apply.");
  }
}, 30000);

console.log("[relay] All relays started. Press Ctrl+C to stop.");
