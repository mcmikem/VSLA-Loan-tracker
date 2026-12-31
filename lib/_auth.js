/**
 * Upgrade #22/#23 — session auth (phone + PIN) + server-side RBAC.
 *
 *   POST /api/auth/login  { groupId, accountId, pin } -> { token, account }
 *   Other endpoints accept:  Authorization: Bearer <token>
 *
 * PINs are verified with scrypt (new `hash:` stored values) with a
 * constant-time fallback for legacy seed PINs. Sessions are HMAC-signed
 * (node:crypto, no dependency) and expire after 24h.
 *
 * Open-dev mode: until SESSION_SECRET is set in Vercel env vars, protected
 * endpoints keep working unauthenticated so pilots are never locked out.
 * Set SESSION_SECRET (any long random string) to enforce login.
 */
import crypto from 'node:crypto';
import { timingSafeEqual } from 'node:crypto';

const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

function secret() {
  return process.env.SESSION_SECRET || 'dev-only-insecure-secret';
}

export function authEnforced() {
  return !!process.env.SESSION_SECRET;
}

// ---------- PIN hashing ----------
export function hashPin(pin) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(pin), salt, 32).toString('hex');
  return `hash:${salt}:${hash}`;
}

// What the app stores on the phone, and sends back with every save:
// offline1:d<0|1>:<salt>:<iterated sha256>. Mirrors src/utils/pin.ts.
function verifyOfflinePin(pin, stored) {
  const [, , saltHex, expected] = stored.split(':');
  const salt = Buffer.from(saltHex, 'hex');
  const sha = (...parts) => crypto.createHash('sha256').update(Buffer.concat(parts)).digest();
  let digest = sha(salt, Buffer.from(String(pin), 'utf8'));
  for (let i = 1; i < 2000; i++) digest = sha(digest, salt);
  const want = Buffer.from(expected, 'hex');
  return digest.length === want.length && timingSafeEqual(digest, want);
}

export function verifyPin(pin, stored) {
  // A blanked PIN opens nothing, not even for a blank guess.
  if (!stored) return false;
  try {
    if (stored && stored.startsWith('offline1:')) return verifyOfflinePin(pin, stored);
    if (stored && stored.startsWith('hash:')) {
      const [, salt, expected] = stored.split(':');
      const actual = crypto.scryptSync(String(pin), salt, 32).toString('hex');
      const a = Buffer.from(actual, 'hex');
      const b = Buffer.from(expected, 'hex');
      return a.length === b.length && timingSafeEqual(a, b);
    }
    // Legacy seed PINs (plaintext '1234'): constant-time compare, migrate on login.
    const a = Buffer.from(String(pin));
    const b = Buffer.from(String(stored || ''));
    return a.length === b.length && timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

// ---------- PIN attempt lockout ----------
/**
 * A per-account counter for wrong PINs.
 *
 * The IP rate limit (10/min) is the wrong shape for a 4-digit PIN. A village
 * behind one carrier NAT shares a bucket, so the limit punishes honest
 * neighbours and stops nothing; an attacker with a few IPs simply multiplies
 * their guesses; and the buckets live in memory, so a serverless cold start
 * wipes them. Left alone, 10 guesses a minute exhausts all 10,000 PINs in
 * about 17 hours.
 *
 * This counts failures against the *account*, persisted with it, so it
 * survives a redeploy and cannot be sidestepped by changing IP. After a few
 * free attempts the wait doubles each time and is capped at an hour, which
 * makes guessing the remaining PINs take longer than anybody will sit and
 * wait. A correct PIN clears the counter.
 *
 * It is a delay, never a permanent lock: in a village a permanent lock with no
 * admin override would simply strand the group. The escalating wait is what
 * makes the attack impractical, not the lockout itself.
 *
 * It also only slows *wrong* PINs. A correct PIN always signs in, even inside
 * a wait: refusing it would buy no security, since anyone who had it would not
 * be guessing, and it would lock out a treasurer who remembers their own PIN.
 */
export const PIN_FREE_ATTEMPTS = 5;
export const PIN_MAX_LOCK_MS = 60 * 60 * 1000;

/** Milliseconds an account must wait, given how many PINs it has got wrong. */
export function pinLockMs(failures) {
  const over = failures - PIN_FREE_ATTEMPTS;
  if (over <= 0) return 0;
  return Math.min(PIN_MAX_LOCK_MS, 1000 * 2 ** (over - 1));
}

/** How long is left on the lock, in ms. 0 means they may try. */
export function pinLockedFor(account, now = Date.now()) {
  const lock = account && account.pinLock;
  if (!lock || typeof lock.until !== 'number') return 0;
  return Math.max(0, lock.until - now);
}

/** True when the account exists and is currently waiting out a wrong-PIN lock. */
export function isPinLocked(account, now = Date.now()) {
  return pinLockedFor(account, now) > 0;
}

/** Record one wrong PIN against the account. Returns the new failure count. */
export function notePinFailure(account, now = Date.now()) {
  const failures = (account.pinLock?.failures ?? 0) + 1;
  account.pinLock = { failures, until: now + pinLockMs(failures) };
  return failures;
}

/** A correct PIN clears the record entirely. */
export function clearPinFailures(account) {
  if (account && account.pinLock) account.pinLock = undefined;
}

// ---------- sessions ----------
function b64url(obj) {
  return Buffer.from(JSON.stringify(obj)).toString('base64url');
}

export function issueSession({ accountId, groupId, role, name }) {
  const header = b64url({ alg: 'HS256', typ: 'VSLA' });
  const body = b64url({
    sub: accountId,
    groupId,
    role,
    name,
    iat: Date.now(),
    exp: Date.now() + SESSION_TTL_MS,
  });
  const sig = crypto.createHmac('sha256', secret()).update(`${header}.${body}`).digest('hex');
  return `${header}.${body}.${sig}`;
}

export function readSession(req) {
  const auth = req.headers?.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  const expected = crypto.createHmac('sha256', secret()).update(`${header}.${body}`).digest('hex');
  try {
    const a = Buffer.from(sig, 'hex');
    const b = Buffer.from(expected, 'hex');
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!payload.exp || payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

// ---------- RBAC ----------
const ROLE_RANK = { member: 1, keyholder: 2, chairperson: 3, treasurer: 3, secretary: 4 };

/**
 * Pure rank comparison, shared by every guard (Vercel functions and the local
 * Express server must never disagree about who may move money).
 */
export function roleAtLeast(role, minRole) {
  return (ROLE_RANK[role] || 0) >= (ROLE_RANK[minRole] || 1);
}

/**
 * Gate an endpoint. `minRole` examples: 'member' (any signed-in user),
 * 'treasurer' (treasurer+secretary+chairperson), 'secretary' (top only).
 * Returns the session (or null in open-dev mode). Sends 401/403 on failure.
 */
export function requireRole(req, res, minRole = 'member') {
  const session = readSession(req);
  if (!session) {
    if (!authEnforced()) return null; // open-dev mode: allow, audited as 'offline-device'
    res.status(401).json({ error: 'Sign-in required. POST /api/auth/login with groupId, accountId and PIN.' });
    return undefined;
  }
  if (!roleAtLeast(session.role, minRole)) {
    res.status(403).json({ error: `Requires ${minRole} role or above.` });
    return undefined;
  }
  return session;
}

export function actorName(req, session) {
  if (session?.name) return `${session.name} (${session.role})`;
  return 'offline-device';
}

/**
 * Group binding: a session issued for group A can never read or write group
 * B's ledger — even with an officer role. Open-dev mode (no secret) skips
 * the check so pilots stay frictionless. Returns true when allowed.
 */
export function requireGroup(req, res, groupId) {
  if (!authEnforced()) return true;
  const session = readSession(req);
  if (!session) {
    res.status(401).json({ error: 'Sign-in required.' });
    return false;
  }
  if (session.groupId !== groupId) {
    res.status(403).json({ error: 'This sign-in belongs to a different savings group.' });
    return false;
  }
  return true;
}

// ---------- who gets to see PINs ----------
// A four-digit PIN can be guessed from its stored form, so a member's phone is
// sent only its owner's. Officers still get all of them: the two-key approval
// checks a second officer's PIN on the same phone, with no network.

/** A copy of the group with every PIN but this account's blanked. */
export function hideOtherPins(state, accountId) {
  if (!state) return state;
  const hide = (account) => (account && account.id !== accountId ? { ...account, pin: '', pinLock: undefined } : account);
  return {
    ...state,
    currentUser: hide(state.currentUser),
    availableAccounts: (state.availableAccounts || []).map(hide),
    // saved copies of the books carry accounts, and so PINs, inside them
    snapshots: (state.snapshots || []).map((snapshot) => ({ ...snapshot, data: '' })),
  };
}

// ---------- what a member's phone is sent ----------
// A member gets their own records, the group's totals, and the names needed to
// choose who confirms a loan. Anything not listed here stays on the server, so
// a field added later is private until someone decides otherwise.
const MEMBER_SHARED = [
  'groupId', 'journalSeq', 'groupProfile', 'groupName', 'boxIdentifier', 'inviteCode',
  'cycle', 'cycleMonth', 'totalCycleMonths', 'boxCashBalance', 'momoBalance', 'bankBalance',
  'loanFundBalance', 'welfareFundBalance', 'saccoFunds', 'recentMeetingsCount', 'meetings',
  'lastBackupDate', 'activePreset', 'products',
];

const blankMember = ({ id, no, name, initials }) => ({
  id, no, name, initials, zone: '', phone: '', provider: 'MTN', attendance: '',
  sharesCount: 0, sharesTotal: 0, maxBorrowLimit: 0, loanBalance: 0, welfareBalance: 0,
  isKeyholder: false, stamps: [], ledger: [],
});

export function memberView(state, accountId) {
  if (!state) return state;
  const safe = hideOtherPins(state, accountId);
  const accounts = safe.availableAccounts || [];
  const me = accounts.find((account) => account.id === accountId);
  const mine = (state.members || []).find((m) => (me?.memberId ? m.id === me.memberId : !!me?.memberNo && m.no === me.memberNo));
  const own = (list) => (list || []).filter((entry) => !!mine && entry.memberNo === mine.no);
  const view = {};
  for (const key of MEMBER_SHARED) if (safe[key] !== undefined) view[key] = safe[key];
  return {
    ...view,
    // Marks a partial copy. The server refuses to save one over the books.
    memberViewOf: accountId,
    groupTotals: { shares: (state.members || []).reduce((sum, m) => sum + (m.sharesCount || 0), 0) },
    currentUser: me || safe.currentUser,
    // Officers are the group's contacts; other members' accounts are not sent.
    availableAccounts: accounts
      .filter((account) => account.id === accountId || account.role !== 'member')
      .map((account) => (account.id === accountId ? account : { ...account, nationalId: '' })),
    members: (state.members || []).map((m) => (m === mine ? m : blankMember(m))),
    approvals: own(safe.approvals),
    fines: own(safe.fines),
    welfareGrants: own(safe.welfareGrants),
    notifications: own(safe.notifications).filter((note) => note.audience === 'member'),
    snapshots: safe.snapshots,
    // The treasurer's free-text minutes can name people and their debts.
    meetings: (state.meetings || []).map((meeting) => ({ ...meeting, minutes: '' })),
    auditLog: [],
    productSales: [],
    productExpenses: [],
    fundTransfers: [],
  };
}

export function forViewer(state, session) {
  return session?.role === 'member' ? memberView(state, session.sub) : state;
}

/**
 * A phone that was sent blanked PINs, and is later used by an officer, will
 * save those blanks back. Keep what the server already had, or everyone whose
 * PIN was blank would be locked out.
 */
export function keepUnseenApprovals(next, prev) {
  if (!next || !prev) return next;
  // Requests are decided, never deleted. One the saving phone has not heard of
  // (a member asked from their own phone) must survive that phone's save.
  const known = new Set((next.approvals || []).map((a) => a.id));
  const unseen = (prev.approvals || []).filter((a) => !known.has(a.id));
  return unseen.length ? { ...next, approvals: [...unseen, ...(next.approvals || [])] } : next;
}

export function keepStoredPins(next, prev) {
  if (!next || !prev) return next;
  const pins = new Map((prev.availableAccounts || []).map((a) => [a.id, a.pin]));
  const copies = new Map((prev.snapshots || []).map((s) => [s.id, s.data]));
  const keep = (account) => (account && !account.pin && pins.get(account.id) ? { ...account, pin: pins.get(account.id) } : account);
  const out = { ...next };
  if (next.availableAccounts) out.availableAccounts = next.availableAccounts.map(keep);
  if (next.currentUser) out.currentUser = keep(next.currentUser);
  if (next.snapshots) out.snapshots = next.snapshots.map((s) => (!s.data && copies.get(s.id) ? { ...s, data: copies.get(s.id) } : s));
  return out;
}
