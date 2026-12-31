/**
 * Putting the app on the phone's home screen. It matters beyond convenience:
 * an installed app keeps its records when the browser clears old site data.
 */
import { hasUnsynced } from './unsynced';

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export type InstallWay = 'prompt' | 'ios' | 'browser' | null;

const DISMISSED_KEY = 'vsla_install_dismissed_at';
const ASK_AGAIN_MS = 14 * 24 * 60 * 60 * 1000;

let offered: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((listener) => listener());

export function watchInstall(): void {
  if (typeof window === 'undefined') return;
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    offered = event as InstallPromptEvent;
    changed();
  });
  window.addEventListener('appinstalled', () => {
    offered = null;
    changed();
  });
  // Ask the browser not to clear the records when the phone runs low on space.
  void navigator.storage?.persist?.().catch(() => false);
}

export function onInstallChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function installWayFor(userAgent: string, touchPoints: number, hasPrompt: boolean): InstallWay {
  // Links opened inside Facebook, Instagram and the like cannot install.
  if (/FBAN|FBAV|Instagram|Line\/|; wv\)/.test(userAgent)) return 'browser';
  if (hasPrompt) return 'prompt';
  if (/iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && touchPoints > 1)) return 'ios';
  return null;
}

/** Records that exist on this phone and nowhere else. */
function hasUnsentRecords(): boolean {
  try {
    const held = JSON.parse(localStorage.getItem('bakwata_vsla_state') || 'null');
    return !!held && (!!held.pendingSync || hasUnsynced(held.groupId));
  } catch {
    return false;
  }
}

export function installWay(): InstallWay {
  if (typeof window === 'undefined') return null;
  if (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone) return null;
  try {
    if (Date.now() - Number(localStorage.getItem(DISMISSED_KEY) || 0) < ASK_AGAIN_MS) return null;
  } catch {
    return null;
  }
  const way = installWayFor(navigator.userAgent, navigator.maxTouchPoints || 0, !!offered);
  // An iPhone's installed app starts with empty storage, so never send someone
  // there while their records are still waiting in the browser.
  return way === 'ios' && hasUnsentRecords() ? null : way;
}

export async function install(): Promise<void> {
  if (!offered) return;
  const event = offered;
  offered = null;
  await event.prompt();
  await event.userChoice;
  changed();
}

export function dismissInstall(): void {
  try {
    localStorage.setItem(DISMISSED_KEY, String(Date.now()));
  } catch {
    /* storage full: the card simply shows again */
  }
  changed();
}
