import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3456);
const HOST = process.env.HOST || '0.0.0.0';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRoomCode() {
  for (let tries = 0; tries < 50; tries++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += CODE_CHARS[crypto.randomInt(CODE_CHARS.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return String(Date.now()).slice(-4);
}

// Pick the best LAN/WiFi IPv4 address for local offline play
function getLanIp() {
  const nets = os.networkInterfaces();
  const candidates = [];
  for (const [name, addrs] of Object.entries(nets)) {
    if (!addrs) continue;
    for (const a of addrs) {
      if (a.family !== 'IPv4' || a.internal) continue;
      let score = 10;
      if (/^(wl|wifi|wlan)/i.test(name)) score = 100;
      else if (/^(en|eth)/i.test(name)) score = 80;
      else if (/^(docker|br-|veth|virbr|tailscale|wg)/i.test(name)) score = 1;
      if (a.address.startsWith('192.168.')) score += 20;
      else if (a.address.startsWith('10.')) score += 10;
      candidates.push({ name, address: a.address, score });
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  return candidates[0]?.address || '127.0.0.1';
}

// Extract real client IP (works behind Cloudflare Tunnel, Nginx, or local WiFi!)
function getClientIp(req) {
  const cfIp = req.headers['cf-connecting-ip'];
  if (cfIp && typeof cfIp === 'string') return cfIp.trim();
  const xff = req.headers['x-forwarded-for'];
  if (xff && typeof xff === 'string') return xff.split(',')[0].trim();
  const raw = req.socket?.remoteAddress || '127.0.0.1';
  return raw.replace(/^::ffff:/, '');
}

// Compute the public base URL the phone should open (public HTTPS domain when hosted, LAN IP when local)
function getExternalBaseUrl(req) {
  const hostHeader = (req.headers.host || '').trim();
  const isLocal =
    !hostHeader ||
    hostHeader.startsWith('localhost') ||
    hostHeader.startsWith('127.0.0.1') ||
    hostHeader.startsWith('[::1]');

  if (isLocal) {
    return `http://${getLanIp()}:${PORT}`;
  }
  const proto =
    req.headers['x-forwarded-proto'] ||
    (req.headers['cf-visitor'] && String(req.headers['cf-visitor']).includes('https') ? 'https' : null) ||
    'http';
  return `${proto}://${hostHeader}`;
}

function generateQrSvg(text, cb) {
  execFile('qrencode', ['-t', 'SVG', '-m', '2', '-l', 'M', '-o', '-', text], { timeout: 3000 }, (err, stdout) => {
    if (!err && stdout && stdout.includes('<svg')) {
      return cb(null, stdout);
    }
    const pyCode =
      'import sys, qrcode, qrcode.image.svg; ' +
      'img = qrcode.make(sys.argv[1], image_factory=qrcode.image.svg.SvgPathImage, box_size=8, border=2); ' +
      'sys.stdout.buffer.write(img.to_string())';
    execFile('python3', ['-c', pyCode, text], { timeout: 3000 }, (err2, stdout2) => {
      if (!err2 && stdout2 && stdout2.includes('<svg')) {
        return cb(null, stdout2);
      }
      cb(new Error('QR generator unavailable'));
    });
  });
}

// =====================================================================
// Minimal Zero-Dependency RFC 6455 WebSocket Implementation
// =====================================================================
function wsSend(socket, obj) {
  if (!socket || socket.destroyed || !socket.writable) return;
  const payload = Buffer.from(JSON.stringify(obj), 'utf8');
  const len = payload.length;
  let header;
  if (len < 126) {
    header = Buffer.from([0x81, len]);
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x81;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  try {
    socket.write(Buffer.concat([header, payload]));
  } catch {
    // ignore broken pipe
  }
}

function wsPing(socket) {
  if (!socket || socket.destroyed || !socket.writable) return;
  try {
    socket.write(Buffer.from([0x89, 0x00]));
  } catch {}
}

function attachWsDecoder(socket, onMessage, onClose) {
  let buf = Buffer.alloc(0);

  socket.on('data', (chunk) => {
    buf = Buffer.concat([buf, chunk]);
    while (buf.length >= 2) {
      const b0 = buf[0];
      const b1 = buf[1];
      const opcode = b0 & 0x0f;
      const masked = (b1 & 0x80) !== 0;
      let payloadLen = b1 & 0x7f;
      let offset = 2;

      if (payloadLen === 126) {
        if (buf.length < 4) return;
        payloadLen = buf.readUInt16BE(2);
        offset = 4;
      } else if (payloadLen === 127) {
        if (buf.length < 10) return;
        payloadLen = Number(buf.readBigUInt64BE(2));
        offset = 10;
      }

      const maskLen = masked ? 4 : 0;
      if (buf.length < offset + maskLen + payloadLen) return;

      const mask = masked ? buf.subarray(offset, offset + 4) : null;
      const data = Buffer.from(buf.subarray(offset + maskLen, offset + maskLen + payloadLen));
      buf = buf.subarray(offset + maskLen + payloadLen);

      if (masked && mask) {
        for (let i = 0; i < data.length; i++) {
          data[i] ^= mask[i & 3];
        }
      }

      if (opcode === 0x08) {
        try {
          socket.end(Buffer.from([0x88, 0x00]));
        } catch {}
        return;
      }
      if (opcode === 0x09) {
        try {
          socket.write(Buffer.concat([Buffer.from([0x8a, data.length]), data]));
        } catch {}
        continue;
      }
      if (opcode === 0x0a) continue; // Pong
      if (opcode === 0x01) {
        try {
          onMessage(JSON.parse(data.toString('utf8')));
        } catch {
          // ignore invalid json
        }
      }
    }
  });

  socket.on('close', onClose);
  socket.on('error', () => {
    try {
      socket.destroy();
    } catch {}
  });
}

// =====================================================================
// Multi-Room + Same-WiFi Auto-Discovery Hub
// =====================================================================
// roomCode -> { code, hostSocket, clientIp, createdAt, phoneSlots: [null, null] }
const rooms = new Map();
const allSockets = new Set();

// Keep WebSockets alive through Cloudflare / proxies (25s ping)
setInterval(() => {
  for (const s of allSockets) wsPing(s);
}, 25000).unref();

function broadcastRoomStatus(room) {
  if (!room) return;
  const slots = room.phoneSlots.map((p, idx) =>
    p ? { connected: true, slot: idx, name: p.name } : { connected: false, slot: idx, name: '' }
  );
  wsSend(room.hostSocket, { type: 'phone_status', roomCode: room.code, slots });
  room.phoneSlots.forEach((p, idx) => {
    if (p) {
      wsSend(p.socket, {
        type: 'assigned',
        slot: idx,
        roomCode: room.code,
        viaWifi: p.viaWifi,
        slots,
      });
    }
  });
}

function findSameWifiRoom(clientIp) {
  // Match active desktop rooms sharing the exact same public WiFi IP (or localhost during local testing)
  const matching = [];
  for (const r of rooms.values()) {
    if (r.clientIp === clientIp || isSameLocalSubnet(r.clientIp, clientIp)) {
      matching.push(r);
    }
  }
  if (matching.length === 0) return null;
  // Prefer most recent room that still has a free slot; otherwise most recent room on same WiFi
  matching.sort((a, b) => b.createdAt - a.createdAt);
  return matching.find((r) => !r.phoneSlots[0] || !r.phoneSlots[1]) || matching[0];
}

function isSameLocalSubnet(ipA, ipB) {
  const isPrivate = (ip) =>
    ip === '127.0.0.1' ||
    ip === '::1' ||
    ip.startsWith('192.168.') ||
    ip.startsWith('10.') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(ip);
  return isPrivate(ipA) && isPrivate(ipB);
}

function assignPhoneToRoom(room, socket, preferredSlot, name, viaWifi) {
  for (let i = 0; i < 2; i++) {
    if (room.phoneSlots[i]?.socket === socket) room.phoneSlots[i] = null;
  }

  let chosen = -1;
  if (preferredSlot === 0 || preferredSlot === 1) {
    if (!room.phoneSlots[preferredSlot]) {
      chosen = preferredSlot;
    } else {
      const other = preferredSlot === 0 ? 1 : 0;
      chosen = !room.phoneSlots[other] ? other : preferredSlot;
    }
  } else {
    if (!room.phoneSlots[0]) chosen = 0;
    else if (!room.phoneSlots[1]) chosen = 1;
  }

  if (chosen === -1) {
    wsSend(socket, { type: 'full', roomCode: room.code, message: `Room ${room.code} already has 2 players.` });
    return -1;
  }

  if (room.phoneSlots[chosen] && room.phoneSlots[chosen].socket !== socket) {
    wsSend(room.phoneSlots[chosen].socket, { type: 'replaced', message: 'Another phone took this slot.' });
  }

  room.phoneSlots[chosen] = {
    socket,
    name: (name || `Phone ${chosen + 1}`).slice(0, 24),
    viaWifi: Boolean(viaWifi),
  };
  broadcastRoomStatus(room);
  return chosen;
}

// =====================================================================
// HTTP Server
// =====================================================================
const server = http.createServer((req, res) => {
  const parsedUrl = new URL(req.url || '/', `http://localhost:${PORT}`);
  const pathname = parsedUrl.pathname;

  if (pathname === '/api/network-info') {
    const baseUrl = getExternalBaseUrl(req);
    const clientIp = getClientIp(req);
    const sameWifiRooms = [];
    for (const r of rooms.values()) {
      if (r.clientIp === clientIp || isSameLocalSubnet(r.clientIp, clientIp)) {
        sameWifiRooms.push({
          code: r.code,
          freeSlots: r.phoneSlots.filter((p) => !p).length,
        });
      }
    }
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-cache' });
    res.end(
      JSON.stringify({
        baseUrl,
        controllerUrl: `${baseUrl}/controller.html`,
        sameWifiRooms,
      })
    );
    return;
  }

  if (pathname === '/api/qr') {
    const slotParam = parsedUrl.searchParams.get('slot');
    const roomParam = (parsedUrl.searchParams.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    const baseUrl = getExternalBaseUrl(req);
    const qs = new URLSearchParams();
    if (roomParam) qs.set('room', roomParam);
    if (slotParam === '0' || slotParam === '1') qs.set('slot', slotParam);
    const queryStr = qs.toString();
    const targetUrl = `${baseUrl}/controller.html${queryStr ? `?${queryStr}` : ''}`;

    generateQrSvg(targetUrl, (err, svg) => {
      if (err) {
        res.writeHead(500, { 'Content-Type': 'text/plain' });
        res.end('QR generation failed');
        return;
      }
      res.writeHead(200, { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Cache-Control': 'no-cache' });
      res.end(svg);
    });
    return;
  }

  if (pathname === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, rooms: rooms.size }));
    return;
  }

  // Shorthand /pad -> /controller.html
  let relPath =
    pathname === '/' ? 'index.html' : pathname === '/pad' ? 'controller.html' : pathname.replace(/^\/+/, '');
  const fullPath = path.resolve(__dirname, relPath);

  if (!fullPath.startsWith(__dirname)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(fullPath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    const ext = path.extname(fullPath);
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
      'CDN-Cache-Control': 'no-store',
      'Cloudflare-CDN-Cache-Control': 'no-store',
      Pragma: 'no-cache',
    });
    res.end(data);
  });
});

// Handle WebSocket Upgrade on /ws
server.on('upgrade', (req, socket) => {
  const key = req.headers['sec-websocket-key'];
  if (!key) {
    socket.destroy();
    return;
  }

  const accept = crypto
    .createHash('sha1')
    .update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11')
    .digest('base64');

  socket.write(
    'HTTP/1.1 101 Switching Protocols\r\n' +
      'Upgrade: websocket\r\n' +
      'Connection: Upgrade\r\n' +
      `Sec-WebSocket-Accept: ${accept}\r\n\r\n`
  );

  allSockets.add(socket);
  const clientIp = getClientIp(req);
  let role = null;
  let joinedRoom = null;

  attachWsDecoder(
    socket,
    (msg) => {
      if (msg.type === 'register_host') {
        role = 'host';
        // Reuse requested room code if reconnecting and free, else mint a fresh 4-letter code
        const wanted = String(msg.roomCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
        const code = wanted && !rooms.has(wanted) ? wanted : generateRoomCode();
        joinedRoom = {
          code,
          hostSocket: socket,
          clientIp,
          createdAt: Date.now(),
          phoneSlots: [null, null],
        };
        rooms.set(code, joinedRoom);
        wsSend(socket, { type: 'room_ready', roomCode: code });
        broadcastRoomStatus(joinedRoom);
      } else if (msg.type === 'register_phone') {
        role = 'phone';
        const reqCode = String(msg.roomCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
        const prefSlot = msg.slot === 0 || msg.slot === 1 ? msg.slot : null;

        let targetRoom = null;
        let viaWifi = false;
        if (reqCode && rooms.has(reqCode)) {
          targetRoom = rooms.get(reqCode);
        } else if (!reqCode) {
          // Same-WiFi Automatic Discovery!
          targetRoom = findSameWifiRoom(clientIp);
          viaWifi = Boolean(targetRoom);
        }

        if (!targetRoom) {
          wsSend(socket, {
            type: 'need_room',
            message: reqCode
              ? `Room "${reqCode}" not found. Check the 4-letter code on the game screen.`
              : 'No game found on this WiFi yet. Open the game on your PC/TV or enter its 4-letter Room Code!',
          });
          return;
        }

        // Leave previous room if switching
        if (joinedRoom && joinedRoom !== targetRoom) {
          for (let i = 0; i < 2; i++) {
            if (joinedRoom.phoneSlots[i]?.socket === socket) joinedRoom.phoneSlots[i] = null;
          }
          broadcastRoomStatus(joinedRoom);
        }

        joinedRoom = targetRoom;
        assignPhoneToRoom(joinedRoom, socket, prefSlot, msg.name, viaWifi);
      } else if (msg.type === 'switch_slot' && role === 'phone' && joinedRoom) {
        const wanted = msg.slot === 0 ? 0 : 1;
        const curSlot = joinedRoom.phoneSlots.findIndex((p) => p?.socket === socket);
        if (curSlot === -1 || curSlot === wanted) return;
        const otherPhone = joinedRoom.phoneSlots[wanted];
        joinedRoom.phoneSlots[wanted] = joinedRoom.phoneSlots[curSlot];
        joinedRoom.phoneSlots[curSlot] = otherPhone;
        broadcastRoomStatus(joinedRoom);
      } else if (msg.type === 'input' && role === 'phone' && joinedRoom) {
        const curSlot = joinedRoom.phoneSlots.findIndex((p) => p?.socket === socket);
        if (curSlot === -1) return;
        wsSend(joinedRoom.hostSocket, {
          type: 'phone_input',
          slot: curSlot,
          moveX: Number(msg.moveX) || 0,
          moveY: Number(msg.moveY) || 0,
          jump: Boolean(msg.jump),
          action: Boolean(msg.action),
          special: Boolean(msg.special),
          pause: Boolean(msg.pause),
        });
      } else if (msg.type === 'rumble' && role === 'host' && joinedRoom) {
        const target = joinedRoom.phoneSlots[msg.slot];
        if (target) {
          wsSend(target.socket, { type: 'rumble', pattern: msg.pattern || 25 });
        }
      }
    },
    () => {
      allSockets.delete(socket);
      if (role === 'host' && joinedRoom) {
        // Notify connected phones that the host closed
        for (const p of joinedRoom.phoneSlots) {
          if (p) wsSend(p.socket, { type: 'need_room', message: 'Game host closed. Waiting for a new game on this WiFi...' });
        }
        rooms.delete(joinedRoom.code);
      } else if (role === 'phone' && joinedRoom) {
        let changed = false;
        for (let i = 0; i < 2; i++) {
          if (joinedRoom.phoneSlots[i]?.socket === socket) {
            joinedRoom.phoneSlots[i] = null;
            changed = true;
            wsSend(joinedRoom.hostSocket, {
              type: 'phone_input',
              slot: i,
              moveX: 0,
              moveY: 0,
              jump: false,
              action: false,
              special: false,
              pause: false,
            });
          }
        }
        if (changed) broadcastRoomStatus(joinedRoom);
      }
    }
  );
});

server.listen(PORT, HOST, () => {
  const ip = getLanIp();
  console.log(`\n  BUGS LIFE: Cycle of Souls`);
  console.log(`  Listening on:    http://${HOST}:${PORT}`);
  console.log(`  Local WiFi Pad:  http://${ip}:${PORT}/controller.html\n`);
});
