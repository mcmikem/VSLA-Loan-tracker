import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { translations } from '../src/i18n/translations';

type TranslationTree = Record<string, unknown>;

const leafPaths = (value: unknown, prefix = ''): string[] => {
  if (typeof value === 'function' || value === null || typeof value !== 'object') {
    return prefix ? [prefix] : [];
  }

  return Object.entries(value as TranslationTree).flatMap(([key, child]) =>
    leafPaths(child, prefix ? `${prefix}.${key}` : key)
  );
};

const atPath = (tree: TranslationTree, path: string): unknown =>
  path.split('.').reduce<unknown>((value, key) => {
    if (!value || typeof value !== 'object') return undefined;
    return (value as TranslationTree)[key];
  }, tree);

const enPaths = new Set(leafPaths(translations.EN));
const luPaths = new Set(leafPaths(translations.LU));
const errors: string[] = [];

for (const path of enPaths) {
  if (!luPaths.has(path)) errors.push(`Missing Luganda key: ${path}`);
}
for (const path of luPaths) {
  if (!enPaths.has(path)) errors.push(`Unexpected Luganda key: ${path}`);
}

const lu = translations.LU as unknown as TranslationTree;
const requireTerm = (paths: string[], term: string, label: string) => {
  for (const path of paths) {
    const value = atPath(lu, path);
    // Function leaves (e.g. memberBadge) are checked against their source —
    // template literals keep the wording inline.
    const text = typeof value === 'function' ? value.toString() : value;
    if (typeof text !== 'string' || !text.toLocaleLowerCase().includes(term.toLocaleLowerCase())) {
      errors.push(`Inconsistent ${label}: ${path} should contain “${term}”`);
    }
  }
};

requireTerm(
  ['passbook.title', 'passbook.passbookLedger'],
  'Akatabo',
  'passbook wording'
);
// The settled vocabulary. These are the words groups and the landing page both
// use now, so a treasurer meets the same word for the same thing everywhere.
requireTerm(
  ['passbook.selectMemberPrompt', 'passbook.selectMember', 'passbook.memberBadge'],
  'mmemba',
  'member wording'
);
requireTerm(
  ['nav.loans', 'home.loanFund', 'home.newLoan', 'passbook.loanBalance', 'passbook.applyLoanBtn', 'loan.title'],
  'ebbanja',
  'loan wording'
);
requireTerm(
  ['home.strongboxTitle', 'home.vaultStatus', 'home.boxCashBalance', 'meetingClose.title', 'meetingClose.lockBoxBtn'],
  'ebokisi',
  'cash box wording'
);
requireTerm(['home.recordRepayment', 'passbook.repayCashBtn'], 'sasula', 'repayment wording');
requireTerm(['loan.interestRateNotice'], 'magoba', 'interest wording');

const sharePrice = atPath(lu, 'home.sharePrice');
const shareValue = atPath(lu, 'home.shareValue');
if (sharePrice === shareValue) {
  errors.push('Ambiguous share wording: home.sharePrice and home.shareValue are identical');
}

const backupSubtitle = atPath(lu, 'home.simpleSaveBackupSub');
if (typeof backupSubtitle === 'string' && /kweka/i.test(backupSubtitle)) {
  errors.push('Suspicious backup wording: home.simpleSaveBackupSub still uses “Kweka”');
}

/**
 * The settled word for the metal box is "Ebokisi" (see requireTerm above).
 * The dictionary was converted, but ~35 inline Luganda strings inside views
 * and components still say sanduuko / kasanduuko / isanduuko, and this gate
 * could not see them because it only walked the dictionary.
 *
 * Those strings are a language decision, not a mechanical substitution —
 * "akasanduuko" is a different word from "ebokisi", and a Luganda speaker has
 * to decide which is right in each sentence. So this is a RATCHET rather than
 * a hard failure: the count below is the agreed floor, the gate prints the
 * inventory so the debt stays visible, and it fails only if a NEW file starts
 * using a retired word. Fix the language, then lower the number here.
 */
const RETIRED_BOX_WORDS = /sanduuko/gi;
const RETIRED_BOX_WORD_BASELINE: Record<string, number> = {
  'components/AccountProfileModal.tsx': 2,
  'components/BottomNavBar.tsx': 1,
  'components/CashDiscrepancyModal.tsx': 2,
  'components/GroupOnboardingModal.tsx': 2,
  'components/PublicDisplayModal.tsx': 2,
  'components/RecoverySheetModal.tsx': 3,
  'utils/smsReminders.ts': 1,
  'views/AboutView.tsx': 3,
  'views/ApprovalsQueueView.tsx': 1,
  'views/AudioBroadcastView.tsx': 2,
  'views/BackupAuditView.tsx': 3,
  'views/ConstitutionFinesView.tsx': 1,
  'views/GroupSettingsView.tsx': 3,
  'views/HelpView.tsx': 1,
  'views/HomeView.tsx': 6,
  'views/LegalView.tsx': 3,
  'views/MeetingCloseBoxView.tsx': 6,
  'views/MeetingWizardView.tsx': 1,
  'views/MoMoPushView.tsx': 1,
  'views/ReportsView.tsx': 1,
  'views/ShopView.tsx': 3,
  'views/UsersView.tsx': 1,
  'views/WelfareFundView.tsx': 1,
};

const srcFiles = readdirSync('src', { recursive: true, encoding: 'utf8' })
  .filter((name) => /\.tsx?$/.test(name))
  .map((name) => name.replace(/\\/g, '/'));

const retiredBoxWordHits: { file: string; count: number }[] = [];
for (const file of srcFiles) {
  const count = (readFileSync(join('src', file), 'utf8').match(RETIRED_BOX_WORDS) || []).length;
  if (count === 0) continue;
  retiredBoxWordHits.push({ file, count });
  const allowed = RETIRED_BOX_WORD_BASELINE[file] ?? 0;
  if (count > allowed) {
    errors.push(
      `Retired box wording “sanduuko” in ${file}: ${count} use(s), ${allowed} agreed. Use “Ebokisi”, or record the new count in RETIRED_BOX_WORD_BASELINE if the word is correct here.`
    );
  }
}
const retiredTotal = retiredBoxWordHits.reduce((sum, h) => sum + h.count, 0);

if (errors.length > 0) {
  console.error(errors.map((error) => `✗ ${error}`).join('\n'));
  process.exitCode = 1;
} else {
  console.log(`✓ Luganda key parity: ${enPaths.size} translation leaves checked`);
  console.log('✓ Member, share-value, and backup terminology checks passed');
  console.log(
    `⚠ Retired box wording still inline in ${retiredBoxWordHits.length} file(s), ${retiredTotal} use(s). The dictionary says “Ebokisi”; these say “sanduuko”. A Luganda speaker should decide each one.`
  );
  for (const hit of retiredBoxWordHits) console.log(`    src/${hit.file} — ${hit.count}`);
}
