/**
 * Phase 16a: the game as an installable web app that plays offline. Registers the service worker
 * (built only, never in development), announces a waiting new version, and keeps the browser's
 * install offer for the Install button. Display only.
 */

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<unknown> };

let installPrompt: InstallPrompt | null = null;
let waiting: ServiceWorker | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((f) => f());

/** Called when the install offer or a new version appears or goes. */
export function onPwaChange(f: () => void): () => void {
  listeners.add(f);
  return () => listeners.delete(f);
}

export const canInstall = () => installPrompt !== null;
export const updateReady = () => waiting !== null;
/** Already running as an installed app (its own window). */
export const installed = () =>
  window.matchMedia?.('(display-mode: standalone)').matches === true ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

export async function install(): Promise<void> {
  const p = installPrompt;
  if (!p) return;
  installPrompt = null;
  notify();
  await p.prompt();
}

/** Switches to the waiting version and reloads (the game autosaves every turn). */
export function applyUpdate(): void {
  if (waiting) switchTo(waiting, navigator.serviceWorker, () => window.location.reload());
}

/**
 * Lets `next` take over, then reloads. When another tab has switched to it already, the takeover
 * this page would wait for is over, and "Reload now" used to do nothing: then it reloads at once.
 */
export function switchTo(
  next: Pick<ServiceWorker, 'state' | 'postMessage'>,
  workers: Pick<ServiceWorkerContainer, 'addEventListener'>,
  reload: () => void,
): void {
  if (next.state !== 'installed') return reload();
  workers.addEventListener('controllerchange', reload, { once: true });
  next.postMessage('skipWaiting');
}

/**
 * How long this version stands back for a stored newer one (presentation timing only). Taking over
 * is a matter of tenths of a second; when something holds it up, the game starts as it is.
 */
const STAND_BACK_MS = 2000;

export interface StoredUpdate {
  /** A newer version has been found and asked to take over: start nothing, the page reloads. */
  found: boolean;
  /**
   * Settles when this version is to start: there is no newer one, or it does not take over because
   * another tab is open, or because of the time limit.
   */
  start: Promise<void>;
}

/**
 * A new version that was stored earlier is used from the start: called before the game loads, so
 * nothing is lost by the reload. Its files are all stored, so this takes a moment only.
 * Speed pass 5: says when this version may start instead. It used to start at once, with a map that
 * the reload threw away again and often had to wait for.
 */
export function useStoredUpdate(
  workers: Pick<ServiceWorkerContainer, 'controller' | 'getRegistration' | 'addEventListener'>,
  reload: () => void,
): StoredUpdate {
  const update: StoredUpdate = { found: false, start: Promise.resolve() };
  if (!workers.controller) return update;
  const ask = async () => {
    const next = (await workers.getRegistration())?.waiting;
    if (!next) return;
    update.found = true;
    await new Promise<void>((start) => {
      const limit = setTimeout(start, STAND_BACK_MS);
      workers.addEventListener(
        'controllerchange',
        () => {
          clearTimeout(limit);
          reload();
        },
        { once: true },
      );
      // The only answer there is: it stays back, another tab is open (sw/sw.js).
      const answer = new MessageChannel();
      answer.port1.onmessage = () => {
        clearTimeout(limit);
        answer.port1.close();
        start();
      };
      next.postMessage('skipWaitingIfAlone', [answer.port2]);
    });
  };
  // (A browser that will not say simply starts the game.)
  update.start = ask().catch(() => {});
  return update;
}

/** Called first of all. Returns whether, and when, this version is to start (useStoredUpdate). */
export function registerPwa(): StoredUpdate {
  const update =
    import.meta.env.PROD && navigator.serviceWorker
      ? useStoredUpdate(navigator.serviceWorker, () => window.location.reload())
      : { found: false, start: Promise.resolve() };
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    installPrompt = e as InstallPrompt;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    installPrompt = null;
    notify();
  });
  // Store the game for offline play a few seconds after the page has loaded, or as soon as a
  // map is on screen, whichever comes first. Never during the first start.
  const later = () => window.setTimeout(startServiceWorker, START_DELAY_MS);
  if (document.readyState === 'complete') later();
  else window.addEventListener('load', later, { once: true });
  return update;
}

/** How long after the page has loaded the offline store starts (presentation timing only). */
const START_DELAY_MS = 4000;

let started = false;
/**
 * Starts the offline store. Called once the world has loaded, so storing the game for offline
 * play does not compete with the first start for the network.
 */
export function startServiceWorker(): void {
  if (started || !import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  started = true;
  void navigator.serviceWorker.register('./sw.js').then((reg) =>
    watchForUpdate(reg, navigator.serviceWorker, (next) => {
      waiting = next;
      notify();
    }),
  );
}

/** Tells of a newer version that is stored and waits while an older one runs this page. */
export function watchForUpdate(
  reg: Pick<ServiceWorkerRegistration, 'active' | 'installing' | 'waiting' | 'addEventListener'>,
  workers: Pick<ServiceWorkerContainer, 'controller'>,
  found: (next: ServiceWorker) => void,
): void {
  if (reg.waiting && workers.controller) found(reg.waiting);
  reg.addEventListener('updatefound', () => {
    const next = reg.installing;
    // On a first visit there is no older version. Asking for the controller below is not enough:
    // Safari's engine may name the first version controller before a page that is busy with the map
    // hears that it is stored, and the banner then offered a newer version that did not exist.
    if (!next || !reg.active) return;
    next.addEventListener('statechange', () => {
      if (next.state === 'installed' && workers.controller) found(next);
    });
  });
}
