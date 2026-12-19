/**
 * The stand-in relay (multiplayer, 19 December 2026): the same rooms as the Cloudflare relay, run
 * by Node on this computer, for development (`npm run relay`) and the tests. A small WebSocket
 * server written here (RFC 6455: text, close, ping and pong frames), so nothing new is installed.
 */
import { createHash } from 'node:crypto';
import { createServer, type IncomingMessage } from 'node:http';
import type { Duplex } from 'node:stream';
import { admit, arrived, departed, route, validCode, type Peer, type Role } from './room.ts';

const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

interface Room {
  peers: Peer[];
  key: string | null;
}

function frame(opcode: number, payload: Buffer): Buffer {
  const n = payload.length;
  const head =
    n < 126
      ? Buffer.from([0x80 | opcode, n])
      : n < 65536
        ? Buffer.from([0x80 | opcode, 126, n >> 8, n & 255])
        : (() => {
            const b = Buffer.alloc(10);
            b[0] = 0x80 | opcode;
            b[1] = 127;
            b.writeBigUInt64BE(BigInt(n), 2);
            return b;
          })();
  return Buffer.concat([head, payload]);
}

/** Reads whole frames from a socket and hands on complete text messages. */
function reader(onText: (s: string) => void, onClose: () => void, onPing: (b: Buffer) => void) {
  let buf = Buffer.alloc(0);
  let parts: Buffer[] = [];
  return (chunk: Buffer) => {
    buf = Buffer.concat([buf, chunk]);
    for (;;) {
      if (buf.length < 2) return;
      const fin = (buf[0]! & 0x80) !== 0;
      const op = buf[0]! & 0x0f;
      const masked = (buf[1]! & 0x80) !== 0;
      let len = buf[1]! & 0x7f;
      let at = 2;
      if (len === 126) {
        if (buf.length < 4) return;
        len = buf.readUInt16BE(2);
        at = 4;
      } else if (len === 127) {
        if (buf.length < 10) return;
        len = Number(buf.readBigUInt64BE(2));
        at = 10;
      }
      const maskAt = at;
      if (masked) at += 4;
      if (buf.length < at + len) return;
      const data = Buffer.from(buf.subarray(at, at + len));
      if (masked) for (let i = 0; i < len; i++) data[i]! ^= buf[maskAt + (i & 3)]!;
      buf = buf.subarray(at + len);
      if (op === 8) return onClose();
      if (op === 9) {
        onPing(data);
        continue;
      }
      if (op === 10) continue;
      parts.push(data);
      if (fin) {
        const whole = Buffer.concat(parts).toString('utf8');
        parts = [];
        onText(whole);
      }
    }
  };
}

export interface LocalRelay {
  port: number;
  close(): Promise<void>;
  /** For tests: cuts one guest's connection as if their network had dropped. */
  drop(code: string, peerId: string): void;
}

export function startLocalRelay(port = 8787): Promise<LocalRelay> {
  const rooms = new Map<string, Room>();
  const sockets = new Map<Peer, Duplex>();
  let nextId = 1;
  const server = createServer((_req, res) => {
    res.writeHead(200, { 'content-type': 'text/plain', 'access-control-allow-origin': '*' });
    res.end('Anno Mundi relay (local)\n');
  });
  const all = new Set<Duplex>();
  server.on('upgrade', (req: IncomingMessage, socket: Duplex) => {
    all.add(socket);
    socket.on('close', () => all.delete(socket));
    const url = new URL(req.url ?? '/', 'http://local');
    const m = /^\/room\/([^/]+)$/.exec(url.pathname);
    const key = req.headers['sec-websocket-key'];
    if (!m || typeof key !== 'string') {
      socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
      return;
    }
    const accept = createHash('sha1')
      .update(key + GUID)
      .digest('base64');
    socket.write(
      'HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n' +
        `Sec-WebSocket-Accept: ${accept}\r\n\r\n`,
    );
    const code = m[1]!;
    const role: Role = url.searchParams.get('role') === 'host' ? 'host' : 'guest';
    const hostKey = url.searchParams.get('key');
    let closed = false;
    const peer: Peer = {
      id: `g${nextId++}`,
      role,
      send(text) {
        if (!closed) socket.write(frame(1, Buffer.from(text, 'utf8')));
      },
      close(c, reason) {
        if (closed) return;
        const b = Buffer.alloc(2 + Buffer.byteLength(reason));
        b.writeUInt16BE(c, 0);
        b.write(reason, 2);
        socket.write(frame(8, b));
        socket.end();
        gone();
      },
    };
    if (role === 'host') peer.id = 'host';
    const room = rooms.get(code) ?? { peers: [], key: null };
    const problem = validCode(code) ? admit(room.peers, role, hostKey, room.key) : 'bad code';
    if (problem) {
      peer.send(JSON.stringify({ t: 'error', reason: problem }));
      peer.close(4000, problem);
      return;
    }
    if (role === 'host') room.key = hostKey;
    rooms.set(code, room);
    room.peers.push(peer);
    sockets.set(peer, socket);
    function gone() {
      if (closed) return;
      closed = true;
      sockets.delete(peer);
      const i = room.peers.indexOf(peer);
      if (i < 0) return;
      room.peers.splice(i, 1);
      departed(room.peers, peer);
      if (room.peers.length === 0) rooms.delete(code);
    }
    socket.on(
      'data',
      reader(
        (t) => route(room.peers, peer, t),
        () => {
          socket.end();
          gone();
        },
        (b) => socket.write(frame(10, b)),
      ),
    );
    socket.on('close', gone);
    socket.on('error', gone);
    arrived(room.peers, peer);
  });
  return new Promise((resolve) => {
    server.listen(port, () => {
      const addr = server.address();
      const actual = typeof addr === 'object' && addr ? addr.port : port;
      resolve({
        port: actual,
        close: () =>
          new Promise<void>((done) => {
            for (const s of all) s.destroy();
            server.closeAllConnections();
            server.close(() => done());
          }),
        drop(code, peerId) {
          const p = rooms.get(code)?.peers.find((x) => x.id === peerId);
          if (p) sockets.get(p)?.destroy();
        },
      });
    });
  });
}
