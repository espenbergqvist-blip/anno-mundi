/**
 * The relay on Cloudflare (multiplayer, 19 December 2026): a Worker that sends each game's
 * connections to one Durable Object named by the game's code. Nothing about a game is kept except
 * the host's key, and only while someone is connected. Deployed by `.github/workflows/relay.yml`.
 * The room logic is shared with the stand-in relay (`room.ts`).
 */
import { admit, arrived, departed, route, validCode, type Peer, type Role } from './room.ts';

// The few Cloudflare types used here (declared, so nothing new is installed).
interface CfSocket {
  send(text: string): void;
  close(code?: number, reason?: string): void;
  accept(): void;
  serializeAttachment(v: unknown): void;
  deserializeAttachment(): unknown;
}
interface DurableObjectState {
  acceptWebSocket(ws: CfSocket, tags?: string[]): void;
  getWebSockets(): CfSocket[];
  storage: {
    get(key: string): Promise<unknown>;
    put(key: string, value: unknown): Promise<void>;
    deleteAll(): Promise<void>;
  };
}
interface Namespace {
  idFromName(name: string): unknown;
  get(id: unknown): { fetch(request: Request): Promise<Response> };
}
interface Env {
  ROOMS: Namespace;
  /** Pages allowed to connect, comma-separated (the game's own address and local development). */
  ALLOWED_ORIGINS: string;
}
declare const WebSocketPair: { new (): { 0: CfSocket; 1: CfSocket } };

type Attached = { id: string; role: Role };

export class RelayRoom {
  constructor(private readonly state: DurableObjectState) {}

  private peers(): (Peer & { ws: CfSocket })[] {
    return this.state.getWebSockets().map((ws) => {
      const a = ws.deserializeAttachment() as Attached;
      return {
        id: a.id,
        role: a.role,
        ws,
        send: (t: string) => {
          try {
            ws.send(t);
          } catch {
            // A socket closing at this moment: the close handler tells the others.
          }
        },
        close: (c: number, r: string) => ws.close(c, r),
      };
    });
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const role: Role = url.searchParams.get('role') === 'host' ? 'host' : 'guest';
    const key = url.searchParams.get('key');
    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    const stored = ((await this.state.storage.get('key')) as string | undefined) ?? null;
    const peers = this.peers();
    const problem = admit(peers, role, key, stored);
    if (problem) {
      server.accept();
      server.send(JSON.stringify({ t: 'error', reason: problem }));
      server.close(4000, problem);
      return new Response(null, { status: 101, webSocket: client } as ResponseInit);
    }
    if (role === 'host') await this.state.storage.put('key', key);
    const id = role === 'host' ? 'host' : `g${crypto.randomUUID().slice(0, 8)}`;
    this.state.acceptWebSocket(server);
    server.serializeAttachment({ id, role } satisfies Attached);
    const all = this.peers();
    arrived(
      all,
      all.find((p) => p.ws === server)!,
    );
    return new Response(null, { status: 101, webSocket: client } as ResponseInit);
  }

  webSocketMessage(ws: CfSocket, message: string | ArrayBuffer): void {
    if (typeof message !== 'string') return;
    const peers = this.peers();
    const from = peers.find((p) => p.ws === ws);
    if (from) route(peers, from, message);
  }

  async webSocketClose(ws: CfSocket, code: number, reason: string): Promise<void> {
    const peers = this.peers();
    const gone = peers.find((p) => p.ws === ws);
    const rest = peers.filter((p) => p.ws !== ws);
    if (gone) departed(rest, gone);
    if (rest.length === 0) await this.state.storage.deleteAll();
    try {
      ws.close(code === 1005 ? 1000 : code, reason);
    } catch {
      // Already closed.
    }
  }

  async webSocketError(ws: CfSocket): Promise<void> {
    await this.webSocketClose(ws, 1011, 'error');
  }
}

export default {
  fetch(request: Request, env: Env): Promise<Response> | Response {
    const url = new URL(request.url);
    const m = /^\/room\/([^/]+)$/.exec(url.pathname);
    if (!m) return new Response('Anno Mundi relay\n', { status: 200 });
    if (request.headers.get('Upgrade') !== 'websocket')
      return new Response('expected a WebSocket', { status: 426 });
    const origin = request.headers.get('Origin') ?? '';
    const allowed = env.ALLOWED_ORIGINS.split(',').map((s) => s.trim());
    if (!allowed.includes(origin)) return new Response('not allowed', { status: 403 });
    const code = m[1]!;
    if (!validCode(code)) return new Response('bad code', { status: 400 });
    return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(request);
  },
};
