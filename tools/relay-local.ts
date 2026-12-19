/** `npm run relay`: the stand-in relay on this computer (ws://localhost:8787), for development. */
import { startLocalRelay } from '../packages/relay/src/local.ts';

const port = Number(process.env['RELAY_PORT'] ?? 8787);
const relay = await startLocalRelay(port);
console.log(`Anno Mundi relay (local) on ws://localhost:${relay.port}`);
