/**
 * Error reports (Phase 16a; Build Prompt v3, Pillar G item 4; owner decision: a prefilled GitHub
 * issue the player sends). Off by default. Catches errors in the page and the game worker, and
 * builds a plain report the player reads in full before sending. Anonymous: no names, save names,
 * addresses or file paths; the seed and state fingerprint let the game be replayed exactly.
 */

export const ISSUES_URL = 'https://github.com/espenbergqvist-blip/anno-mundi/issues/new';
/** Browsers and GitHub accept addresses of about this length; longer reports are shortened. */
const MAX_URL = 7500;
const MAX_STACK_LINES = 8;

export interface CaughtError {
  message: string;
  stack: string;
  /** Where it happened: the page, or the game worker. */
  where: 'page' | 'worker';
}

export interface ReportContext {
  version: string;
  browser: string;
  map: string;
  scenario: string;
  seed: number | null;
  pacing: number | string | null;
  turn: number | null;
  realm: string | null;
  stateHash: string | null;
}

/** "Chrome 131 on macOS": the browser and system family only, not the full identification string. */
export function browserName(ua: string): string {
  const os = /Windows/.test(ua)
    ? 'Windows'
    : /iPhone|iPad/.test(ua)
      ? 'iOS'
      : /Mac OS X/.test(ua)
        ? 'macOS'
        : /Android/.test(ua)
          ? 'Android'
          : /Linux/.test(ua)
            ? 'Linux'
            : 'another system';
  const m =
    /Edg\/(\d+)/.exec(ua) ??
    /Firefox\/(\d+)/.exec(ua) ??
    /Chrome\/(\d+)/.exec(ua) ??
    /Version\/(\d+).*Safari/.exec(ua);
  const name = /Edg\//.test(ua)
    ? 'Edge'
    : /Firefox\//.test(ua)
      ? 'Firefox'
      : /Chrome\//.test(ua)
        ? 'Chrome'
        : /Safari\//.test(ua)
          ? 'Safari'
          : 'a browser';
  return `${name}${m ? ` ${m[1]}` : ''} on ${os}`;
}

/** Keeps only the file name and line of each stack line: no addresses, folders or user names. */
export function cleanStack(stack: string): string {
  return stack
    .split('\n')
    .slice(0, MAX_STACK_LINES + 1)
    .map((line) =>
      line.replace(/(?:blob:)?(?:https?|file|chrome-extension):\/\/[^\s)]*\/([^/\s)]+)/g, '$1'),
    )
    .map((line) => line.replace(/\/(?:Users|home)\/[^\s)]*\/([^/\s)]+)/g, '$1'))
    .join('\n')
    .trim();
}

/** The whole report, as the player sees it and as it goes into the issue. */
export function buildReport(err: CaughtError | null, c: ReportContext): string {
  const lines = [
    '**What happened**',
    '(Please say in a sentence or two what you were doing.)',
    '',
    '**Error**',
    err ? `${err.where === 'worker' ? 'In the game worker: ' : ''}${err.message}` : '(none caught)',
  ];
  if (err?.stack) lines.push('```', cleanStack(err.stack), '```');
  lines.push(
    '',
    '**Game**',
    `- version: ${c.version}`,
    `- browser: ${c.browser}`,
    `- map: ${c.map}`,
    `- scenario: ${c.scenario}`,
    `- seed: ${c.seed ?? '—'} · pacing: ${c.pacing ?? '—'} · turn: ${c.turn ?? '—'}`,
    `- realm: ${c.realm ?? '—'}`,
    `- state fingerprint: ${c.stateHash ?? '—'}`,
    '',
    'If you can, attach the save (Report window → Download this save) so the game can be replayed exactly.',
  );
  return lines.join('\n');
}

/** The GitHub "new issue" address with title and report filled in. */
export function issueUrl(err: CaughtError | null, report: string): string {
  const title = `Problem report: ${(err?.message ?? 'something went wrong').slice(0, 80)}`;
  const make = (body: string) =>
    `${ISSUES_URL}?title=${encodeURIComponent(title)}&labels=player-report&body=${encodeURIComponent(body)}`;
  let body = report;
  let url = make(body);
  // Shorten the stack first, then the whole body, until it fits.
  while (url.length > MAX_URL && body.length > 200) {
    body = `${body.slice(0, Math.floor(body.length * 0.8))}\n…(shortened)`;
    url = make(body);
  }
  return url;
}

let last: CaughtError | null = null;
const listeners = new Set<(e: CaughtError) => void>();

/** The latest error caught, if any. */
export const lastError = () => last;

export function onError(f: (e: CaughtError) => void): () => void {
  listeners.add(f);
  return () => listeners.delete(f);
}

export function reportError(e: CaughtError): void {
  last = e;
  listeners.forEach((f) => f(e));
}

const fromUnknown = (v: unknown, where: CaughtError['where']): CaughtError => {
  if (v instanceof Error) return { message: v.message, stack: v.stack ?? '', where };
  return { message: String(v), stack: '', where };
};

/** Catches errors in the page (as soon as it starts). */
export function catchErrors(): void {
  window.addEventListener('error', (ev) => {
    if (ev.error || ev.message) reportError(fromUnknown(ev.error ?? ev.message, 'page'));
  });
  window.addEventListener('unhandledrejection', (ev) =>
    reportError(fromUnknown(ev.reason, 'page')),
  );
}

/** Catches errors in the game worker (as soon as it is made). */
export function catchWorkerErrors(worker: Worker): void {
  worker.addEventListener('error', (ev) => reportError(fromUnknown(ev.message, 'worker')));
}
