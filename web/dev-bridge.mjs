import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const VITE_PORT = 5173;
const BRIDGE_PORT = 3000;
const viteBin = path.join(__dirname, 'node_modules', '.bin', 'vite');

if (!fs.existsSync(viteBin)) {
  console.log('Installing web dependencies...');
  execFileSync('npm', ['install', '--no-audit', '--no-fund'], {
    cwd: __dirname,
    stdio: 'inherit',
  });
}

const viteProc = spawn('npm', ['run', 'dev'], {
  cwd: __dirname,
  stdio: 'inherit',
  env: { ...process.env },
});

let shuttingDown = false;

function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  if (!viteProc.killed) {
    viteProc.kill(signal || 'SIGTERM');
  }
  server.close(() => {
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 1500).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

viteProc.on('exit', (code) => {
  if (!shuttingDown) {
    process.exit(code ?? 1);
  }
});

function forwardRequest(req, res, attempt = 0) {
  const proxyReq = http.request(
    {
      hostname: '127.0.0.1',
      port: VITE_PORT,
      path: req.url,
      method: req.method,
      headers: req.headers,
    },
    (proxyRes) => {
      res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
      proxyRes.pipe(res, { end: true });
    }
  );

  proxyReq.on('error', (err) => {
    if (err.code === 'ECONNREFUSED' && attempt < 40 && !shuttingDown) {
      setTimeout(() => forwardRequest(req, res, attempt + 1), 150);
      return;
    }
    if (!res.headersSent) {
      res.writeHead(502, { 'Content-Type': 'text/plain' });
    }
    res.end(`Vite dev server unavailable on port ${VITE_PORT}: ${err.message}`);
  });

  req.pipe(proxyReq, { end: true });
}

const server = http.createServer((req, res) => {
  forwardRequest(req, res);
});

server.on('upgrade', (req, socket, head) => {
  const upstream = net.connect(VITE_PORT, '127.0.0.1', () => {
    const headerLines = [`${req.method} ${req.url} HTTP/${req.httpVersion}`];
    for (let i = 0; i < req.rawHeaders.length; i += 2) {
      headerLines.push(`${req.rawHeaders[i]}: ${req.rawHeaders[i + 1]}`);
    }
    upstream.write(`${headerLines.join('\r\n')}\r\n\r\n`);
    if (head && head.length > 0) {
      upstream.write(head);
    }
    socket.pipe(upstream);
    upstream.pipe(socket);
  });

  upstream.on('error', () => {
    socket.destroy();
  });
  socket.on('error', () => {
    upstream.destroy();
  });
});

server.listen(BRIDGE_PORT, '0.0.0.0', () => {
  console.log(
    `AccessPilot preview bridge listening on 0.0.0.0:${BRIDGE_PORT} -> 127.0.0.1:${VITE_PORT}`
  );
});
