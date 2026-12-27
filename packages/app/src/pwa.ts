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
  if (!waiting) return;
  navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload());
  waiting.postMessage('skipWaiting');
}

/**
 * A new version that was stored earlier is used from the start: called before the game loads, so
 * nothing is lost by the reload. Its files are all stored, so this takes a moment only.
 */
function useStoredUpdate(): void {
  if (!import.meta.env.PROD || !navigator.serviceWorker?.controller) return;
  void navigator.serviceWorker.getRegistration().then((reg) => {
    if (!reg?.waiting) return;
    navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), {
      once: true,
    });
    reg.waiting.postMessage('skipWaitingIfAlone');
  });
}

export function registerPwa(): void {
  useStoredUpdate();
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
  void navigator.serviceWorker.register('./sw.js').then((reg) => {
    const watch = (w: ServiceWorker | null) => {
      if (!w) return;
      w.addEventListener('statechange', () => {
        // A new version is ready while an older one runs this page.
        if (w.state === 'installed' && navigator.serviceWorker.controller) {
          waiting = w;
          notify();
        }
      });
    };
    if (reg.waiting && navigator.serviceWorker.controller) {
      waiting = reg.waiting;
      notify();
    }
    reg.addEventListener('updatefound', () => watch(reg.installing));
  });
}
