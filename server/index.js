import http from 'http';
import path from 'path';
import os from 'os';
import { fileURLToPath } from 'url';
import express from 'express';
import { Server as SocketIOServer } from 'socket.io';
import { createRoomManager } from './roomManager.js';
import { registerSocketHandlers } from './socketHandlers.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

export function createAppServer(options = {}) {
  const app = express();
  app.set('trust proxy', 1);
  const httpServer = http.createServer(app);
  const io = new SocketIOServer(httpServer, {
    cors: { origin: '*' },
    pingInterval: 10000,
    pingTimeout: 20000
  });

  const roomManager = createRoomManager(io, options);
  registerSocketHandlers(io, roomManager);

  app.use('/shared', express.static(path.join(ROOT_DIR, 'shared')));
  app.use(express.static(path.join(ROOT_DIR, 'client')));

  app.get('/offline', (req, res) => {
    res.sendFile(path.join(ROOT_DIR, 'legacy', 'vong-xoay-v1.html'));
  });

  app.get(['/phone', '/mobile'], (req, res) => {
    res.sendFile(path.join(ROOT_DIR, 'client', 'phone.html'));
  });

  app.get('/health', (req, res) => {
    res.json({ ok: true, rooms: roomManager.rooms.size, uptimeSec: Math.round(process.uptime()) });
  });

  app.get('*', (req, res) => {
    res.sendFile(path.join(ROOT_DIR, 'client', 'index.html'));
  });

  return {
    app,
    httpServer,
    io,
    roomManager,
    close: () => new Promise((resolve) => {
      roomManager.shutdown();
      io.close(() => {
        httpServer.close(() => resolve());
      });
    })
  };
}

function getLanIps() {
  const nets = os.networkInterfaces();
  const ips = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        ips.push(net.address);
      }
    }
  }
  return ips;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) {
  const PORT = Number(process.env.PORT || 3000);
  const srv = createAppServer();
  srv.httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`\n🇻🇳 VÒNG XOÁY ĐỒNG TIỀN 3D — MULTIPLAYER SERVER ĐANG CHẠY!`);
    console.log(`   ▶ Local:   http://localhost:${PORT}`);
    getLanIps().forEach(ip => {
      console.log(`   ▶ Wi-Fi:   http://${ip}:${PORT}`);
    });
    console.log(`   ▶ Phone:   http://localhost:${PORT}/phone`);
    console.log(`   ▶ Offline: http://localhost:${PORT}/offline`);
    console.log(`   💡 Mở link Wi-Fi trên điện thoại để chơi trực tiếp hoặc cài PWA lên màn hình chính.\n`);
  });

  const gracefulShutdown = (signal) => {
    console.log(`\nNhận tín hiệu ${signal}, đang đóng server an toàn...`);
    srv.close().then(() => process.exit(0));
  };
  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
}
