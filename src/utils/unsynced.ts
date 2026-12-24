/**
 * Has this phone got changes the server has not confirmed? While it does, a
 * fetch must not replace the local records with the server's older copy.
 */
const key = (groupId: string) => `vsla_unsynced_v1:${groupId}`;

export function markUnsynced(groupId: string): void {
  try {
    localStorage.setItem(key(groupId), '1');
  } catch {
    /* storage full: the records themselves matter more than this flag */
  }
}

export function markSynced(groupId: string): void {
  try {
    localStorage.removeItem(key(groupId));
  } catch {
    /* ignore */
  }
}

export function hasUnsynced(groupId: string): boolean {
  try {
    return localStorage.getItem(key(groupId)) === '1';
  } catch {
    return false;
  }
}
