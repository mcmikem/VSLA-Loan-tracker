import React, { useState } from 'react';
import { FundTransfer, Language, MeetingRecord, ScreenId, UserAccount } from '../types';
import { getTranslations } from '../i18n/translations';
import { FundLocationsCard } from '../components/FundLocationsCard';
import { SpeakButton } from '../components/SpeakButton';
import { speakableAmount } from '../utils/speech';
import { FundLocation } from '../utils/fundLocations';
import { meetingTotals, meetingsInPeriod, type PeriodKey } from '../utils/meetings';

const PERIODS: { key: PeriodKey; labelKey: 'periodThisCycle' | 'periodLast30' | 'periodLast90' | 'periodAll' }[] = [
  { key: 'thisCycle', labelKey: 'periodThisCycle' },
  { key: 'last30', labelKey: 'periodLast30' },
  { key: 'last90', labelKey: 'periodLast90' },
  { key: 'all', labelKey: 'periodAll' },
];

interface HomeViewProps {
  onNavigate: (screen: ScreenId) => void;
  pendingApprovalsCount: number;
  boxCashBalance: number;
  loanFundBalance: number;
  welfareFundBalance: number;
  recentMeetingsCount?: number;
  /**
   * Sealed-meeting history, for the period toggle. Optional: a group that
   * saved before this existed has none, and the toggle must say so rather
   * than show an empty total as though it were a real one.
   */
  meetings?: MeetingRecord[];
  totalMembersCount?: number;
  currentUser?: UserAccount;
  onOpenAccountModal?: () => void;
  activePreset?: string;
  groupName?: string;
  boxIdentifier?: string;
  inviteCode?: string;
  onOpenGroupModal?: (tab?: 'register' | 'join' | 'directory') => void;
  onOpenShareInvite?: () => void;
  language?: Language;
  /** Simple Mode: 3 giant Friday steps, no SaaS/testing jargon. Default ON. */
  simpleMode?: boolean;
  /** Real computed figures — never hardcode money on this screen. */
  queueTotal?: number;
  cycle?: number;
  cycleMonth?: number;
  totalCycleMonths?: number;
  sharePrice?: number;
  totalShares?: number;
  /** Member-first entry: the signed-in member's own figures. */
  myMemberName?: string;
  mySavings?: number;
  myLoanBalance?: number;
  onOpenMyAccount?: () => void;
  /** Group market teaser: neighbours' ventures on sale. */
  marketCount?: number;
  onOpenShop?: () => void;
  /** Fund locations: cash vs MoMo float vs bank. */
  momoBalance?: number;
  bankBalance?: number;
  fundTransfers?: FundTransfer[];
  onTransferFunds?: (from: FundLocation, to: FundLocation, amount: number, note: string) => string | null;
  /** False when this officer does not hold the box key. */
  canMoveFloat?: boolean;
  /** Connectivity state for the one compact status card. */
  isOnline?: boolean;
  showLocalOnly?: boolean;
  /** First-run checklist progress (officer home only). */
  hasMembers?: boolean;
  hasSecondOfficer?: boolean;
  hasMet?: boolean;
  hasBackup?: boolean;
}

export const HomeView: React.FC<HomeViewProps> = ({
  onNavigate,
  pendingApprovalsCount,
  boxCashBalance,
  loanFundBalance,
  welfareFundBalance,
  recentMeetingsCount = 0,
  meetings = [],
  totalMembersCount = 0,
  currentUser,
  onOpenAccountModal,
  activePreset,
  groupName,
  boxIdentifier,
  inviteCode = '—',
  onOpenGroupModal,
  onOpenShareInvite,
  language = 'EN',
  simpleMode = true,
  queueTotal = 0,
  cycle = 1,
  cycleMonth = 1,
  totalCycleMonths = 10,
  sharePrice = 10000,
  totalShares = 0,
  myMemberName,
  mySavings,
  myLoanBalance,
  onOpenMyAccount,
  marketCount = 0,
  onOpenShop,
  momoBalance = 0,
  bankBalance = 0,
  fundTransfers = [],
  onTransferFunds,
  canMoveFloat = true,
  isOnline = true,
  showLocalOnly = false,
  hasMembers = false,
  hasSecondOfficer = true,
  hasMet = false,
  hasBackup = false,
}) => {
  const formatUGX = (num: number) => num.toLocaleString('en-US');
  const t = getTranslations(language);
  const str = (en: string, lu: string) => language === 'LU' ? lu : en;
  const displayGroupName = !groupName || groupName === 'Savings Group' ? str('Savings Group', 'Ekibiina eky’okutereka') : groupName;
  const displayBoxIdentifier = !boxIdentifier || boxIdentifier === 'BOX' ? str('BOX', 'EBOKISI') : boxIdentifier;
  const isMember = currentUser?.role === 'member';
  const displayRoleTitle = currentUser
    ? language === 'LU'
      ? {
          secretary: 'Omuwandiisi omukulu era omubazi w’ebokisi',
          treasurer: 'Omuwanika era omukwasi w’ekisumuluzo 2',
          keyholder: 'Omukwasi w’ekisumuluzo',
          chairperson: 'Ssentebe w’ekibiina',
          member: 'Mmemba',
        }[currentUser.role]
      : currentUser.roleTitle
    : str('Group officer', 'Omukungu w’ekibiina');
  const cyclePct = Math.min(100, Math.round((cycleMonth / Math.max(1, totalCycleMonths)) * 100));
  // One language per label — the app language wins, no stacked second language.
  const dual = (primary: string) => (
    <span className="text-left leading-tight">
      <span className="block">{primary}</span>
    </span>
  );

  // ---- SIMPLE MODE: what a village member needs on Friday, nothing else ----
  const [checklistHidden, setChecklistHidden] = useState(false);
  // Advanced mode only. Re-sums the sealed-meeting history on each change,
  // so the figure under the toggle is always a real sum of real records.
  const [period, setPeriod] = useState<PeriodKey>('thisCycle');
  const periodTotals = meetingTotals(meetingsInPeriod({ meetings, cycle }, period));
  if (simpleMode) {
    const checklistDismissed = (() => {
      try {
        return localStorage.getItem('vsla_checklist_done') === '1';
      } catch {
        return true;
      }
    })();
    const checklist = [
      { done: hasMembers, label: str('Add members', 'Yongerako bammemba'), screen: 'member_passbook' as ScreenId },
      { done: hasSecondOfficer, label: str('Add a second officer (needed for loans)', 'Yongerako omukungu ow’okubiri (yeetaagisa ku mabanja)'), screen: 'users' as ScreenId },
      { done: hasMet, label: str('Run the first meeting', 'Tuula olukiiko olusooka'), screen: 'meeting_wizard' as ScreenId },
      { done: hasBackup, label: str('Save a backup', 'Tereka backup'), screen: 'backup' as ScreenId },
    ];
    const showChecklist = !checklistDismissed && checklist.some((c) => !c.done);
    const dismissChecklist = () => {
      try {
        localStorage.setItem('vsla_checklist_done', '1');
      } catch {}
      setChecklistHidden(true);
    };
    return (
      <main className="flex-1 px-4 pt-3 pb-8 space-y-4 max-w-lg mx-auto w-full">
        {/* Box cash, huge — plain words: counted cash in the metal box */}
        <section className="relative overflow-hidden isolate bg-primary-container text-white rounded-[28px] p-5 shadow-lg">
          {/* brand watermark, like the balance card on the landing page */}
          <span
            aria-hidden="true"
            className="pointer-events-none select-none absolute -right-4 -bottom-6 -z-10 font-extrabold text-[88px] leading-none tracking-tighter text-white/[0.05]"
          >
            VSLA
          </span>
          <span
            aria-hidden="true"
            className="absolute right-4 top-4 w-10 h-10 rounded-full bg-lime text-forest flex items-center justify-center"
          >
            <span className="material-symbols-outlined">account_balance_wallet</span>
          </span>
          <p className="text-xs text-primary-fixed uppercase tracking-wider font-semibold pr-12">
             {str(t.home.boxCashBalance, 'Ssente mu ebokisi')}
          </p>
          <p className="font-mono font-bold tracking-tight mt-1">
            <span className="text-xl align-top mr-1">UGX</span>
            <span className="text-4xl">{formatUGX(boxCashBalance)}</span>
          </p>
          <p className="text-xs text-primary-fixed/80 mt-1">
             {str('Physical cash counted in the metal box', 'Ssente enkalu ezibaliddwa mu ebokisi')}
            {recentMeetingsCount > 0 && (
              <span> · {t.home.meetingNumber(recentMeetingsCount)}</span>
            )}
          </p>
          <SpeakButton
            tone="dark"
            className="mt-3"
            label={str('Read aloud', 'Soma mu ddoboozi')} // okusoma = to read (D4G row 22)
            text={`Box cash in the metal box: ${speakableAmount(boxCashBalance)} shillings.`}
          />
          <div className="flex flex-wrap gap-1.5 mt-3">
            <span className="px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-bold">
              {t.home.welfareFund}: <span className="font-mono">UGX {formatUGX(welfareFundBalance)}</span>
            </span>
            {(momoBalance > 0 || bankBalance > 0) && (
              <>
                {momoBalance > 0 && (
                  <span className="px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-bold">
                    MoMo: <span className="font-mono">UGX {formatUGX(momoBalance)}</span>
                  </span>
                )}
                {bankBalance > 0 && (
                  <span className="px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-bold">
                     {str('Bank', 'Bbanka')}: <span className="font-mono">UGX {formatUGX(bankBalance)}</span>
                  </span>
                )}
              </>
            )}
          </div>
        </section>

        {/* Members read the group's figures; running the group is the officers' job. */}
        {!isMember && (
          <>
            {/* 3 giant Friday steps */}
            <section className="space-y-3">
               <h2 className="font-bold text-on-surface px-0.5">{str(t.home.simpleSteps, 'Emitendera 3 buli wiiki')}</h2>
              <button
                type="button"
                onClick={() => onNavigate('meeting_wizard')}
                className="w-full min-h-[72px] flex items-center gap-3 px-4 py-3 bg-lime text-forest rounded-2xl font-bold text-lg shadow active:scale-[0.99]"
              >
                <span className="w-10 h-10 rounded-full bg-primary text-lime flex items-center justify-center font-bold text-xl shrink-0">1</span>
                 {dual(str(t.home.startMeeting, 'Tandika olukiiko lwa wiiki'))}
                <span className="material-symbols-outlined ml-auto">arrow_forward</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('member_passbook')}
                className="w-full min-h-[72px] flex items-center gap-3 px-4 py-3 bg-surface-card border-2 border-border-strong rounded-2xl font-bold text-lg text-primary shadow-sm active:scale-[0.99]"
              >
                <span className="w-10 h-10 rounded-full bg-primary text-lime flex items-center justify-center font-bold text-xl shrink-0">2</span>
                {dual(str(t.nav.members, 'Bammemba'))}
                <span className="material-symbols-outlined ml-auto">arrow_forward</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('approvals')}
                className="w-full min-h-[72px] flex items-center gap-3 px-4 py-3 bg-surface-card border-2 border-border-strong rounded-2xl font-bold text-lg text-primary shadow-sm active:scale-[0.99]"
              >
                <span className="w-10 h-10 rounded-full bg-primary text-lime flex items-center justify-center font-bold text-xl shrink-0">3</span>
                {dual(str(t.nav.approvals, 'Okukkiriza'))}
                {pendingApprovalsCount > 0 && (
                  <span className="ml-1 px-2 py-0.5 rounded-full bg-status-warn-bg text-status-warn-tx text-xs font-bold border border-[#FDE68A]">
                    {pendingApprovalsCount}
                  </span>
                )}
                <span className="material-symbols-outlined ml-auto">arrow_forward</span>
              </button>
            </section>

            {/* The two things the 3 steps above do not cover: lending and welfare.
                Simple mode is the default home, so a strip living only in the
                full-officer branch would be near-unreachable. Duplicating meeting
                and members here would just be noise — these are the genuine gaps. */}
            <section
              aria-label={str('During the meeting', 'Mu lukiiko')}
              className="grid grid-cols-2 gap-2"
            >
              {[
                { id: 'new_loan' as ScreenId, icon: 'real_estate_agent', label: t.home.newLoan, labelLu: 'Ebbanja' },
                { id: 'welfare_fund' as ScreenId, icon: 'emergency', label: t.home.welfareGrant, labelLu: 'Obuyambi' },
              ].map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => onNavigate(a.id)}
                  className="min-h-[64px] flex flex-col items-center justify-center gap-1 p-2 bg-surface-card border border-border-line rounded-lg hover:border-primary active:bg-surface-container transition-colors shadow-[0px_1px_3px_rgba(0,0,0,0.05)]"
                >
                  <span className="material-symbols-outlined text-[22px] text-primary" aria-hidden="true">
                    {a.icon}
                  </span>
                  <span className="text-[11px] text-on-surface text-center leading-tight line-clamp-2">
                    {str(a.label, a.labelLu)}
                  </span>
                </button>
              ))}
            </section>

            {/* One compact status card: approvals + backup + sync. Neutral — never red.
                Red is reserved for money-at-risk (cash gaps, default PIN). */}
            {(pendingApprovalsCount > 0 || !hasBackup || !isOnline || showLocalOnly) && (
              <section className="rounded-xl bg-surface-card border border-border-strong p-3 shadow-sm space-y-1">
                {pendingApprovalsCount > 0 && (
                  <button
                    type="button"
                    onClick={() => onNavigate('approvals')}
                    className="w-full flex items-center gap-2.5 text-left active:scale-[0.99] min-h-[48px]"
                  >
                    <span className="w-9 h-9 rounded-full bg-primary text-lime flex items-center justify-center font-bold text-sm shrink-0">
                      {pendingApprovalsCount}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-bold text-sm text-primary">
                         {pendingApprovalsCount} {str(t.home.pendingApprovals, 'Ebirindirira okukkirizibwa')}
                       </span>
                       <span className="block text-xs text-secondary font-bold underline">{str(t.home.reviewQueue, 'Kebera ebirindirira →')}</span>
                    </span>
                    <span className="material-symbols-outlined text-primary">arrow_forward</span>
                  </button>
                )}
                {!hasBackup && (
                  <button
                    type="button"
                    onClick={() => onNavigate('backup')}
                    className="w-full flex items-center gap-2.5 text-left active:scale-[0.99] min-h-[48px] border-t border-border-line pt-2 first:border-t-0 first:pt-0"
                  >
                    <span className="w-9 h-9 rounded-full bg-[#DCFCE7] text-secondary flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined text-[20px]">cloud_sync</span>
                    </span>
                    <span className="min-w-0 flex-1">
                       <span className="block font-bold text-sm text-primary">{str(t.home.simpleSaveBackup, 'Tereka backup')}</span>
                       <span className="block text-xs text-text-muted">{str(t.home.simpleSaveBackupSub, 'Tereka kkopi ng’olukiiko luwedde')}</span>
                    </span>
                    <span className="material-symbols-outlined text-primary">arrow_forward</span>
                  </button>
                )}
                {(!isOnline || showLocalOnly) && (
                  <p className="flex items-center gap-1.5 text-xs text-text-muted border-t border-border-line pt-2">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${isOnline ? 'bg-secondary' : 'bg-status-warn-tx'}`} />
                     {!isOnline
                       ? str('Offline — saved on this phone', 'Tewali mutimbagano — biterekeddwa ku ssimu eno')
                       : str('Saved on this phone only', 'Biterekeddwa ku ssimu eno yokka')}
                  </p>
                )}
              </section>
            )}

            {/* First-run checklist: three things, then it disappears forever */}
            {showChecklist && !checklistHidden && (
              <section className="rounded-2xl bg-primary text-white p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="font-bold text-sm">
                    {str('Start here — 3 steps', 'Tandikira wano — emitendera 3')}
                  </p>
                  <button
                    type="button"
                    onClick={dismissChecklist}
                    className="text-white/60 hover:text-white text-xs font-bold px-1"
                    aria-label={str('Dismiss', 'Ggalawo')}
                  >
                    ✕
                  </button>
                </div>
                {checklist.map((c) => (
                  <button
                    key={c.label}
                    type="button"
                    onClick={() => onNavigate(c.screen)}
                    className="w-full flex items-center gap-2.5 text-left active:scale-[0.99]"
                  >
                    <span
                      className={`w-7 h-7 rounded-full text-sm font-bold flex items-center justify-center shrink-0 ${
                        c.done ? 'bg-lime text-forest' : 'bg-white/15 text-white border border-white/30'
                      }`}
                    >
                      {c.done ? '✓' : '○'}
                    </span>
                    <span className={`text-sm font-bold ${c.done ? 'line-through opacity-60' : ''}`}>{c.label}</span>
                  </button>
                ))}
              </section>
            )}
          </>
        )}
        {/* Quiet way out — one text link, nothing competing */}
        <button
          type="button"
          onClick={() => onNavigate('help')}
          className="w-full py-3 text-center text-sm font-bold text-secondary underline active:scale-[0.99]"
        >
           {str('Need help? Ask here', 'Weetaaga obuyambi? Buuza wano')}
        </button>
      </main>
    );
  }

  return (
    <main className="flex-1 px-4 pt-3 pb-8 space-y-4 max-w-lg mx-auto w-full">
      {/* SaaS Group Banner & Invite Bar */}
      <section
        aria-label={str('Group Identity & Invite Code', 'Erinnya ly’ekibiina ne koodi y’okuyita')}
        className="rounded-xl bg-surface-card border border-border-strong p-3 shadow-sm flex items-center justify-between gap-2.5 flex-wrap"
      >
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-secondary/15 text-secondary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[18px]">domain</span>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
                 <span className="font-bold text-xs text-primary truncate max-w-[150px] sm:max-w-xs">{displayGroupName}</span>
              <span className="text-[10px] px-1.5 py-0.2 bg-primary/10 text-primary rounded font-mono font-bold">
                 {displayBoxIdentifier}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-text-muted">
              <span>{t.home.groupCode}:</span>
              <button
                type="button"
                onClick={onOpenShareInvite}
                className="font-mono font-bold text-secondary hover:underline flex items-center gap-0.5"
                 title={str('Click to view full invite kit & share link', 'Nyiga okulaba koodi ne linki y’okugigabana')}
              >
                <span>{inviteCode}</span>
                <span className="material-symbols-outlined text-[12px]">share</span>
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {onOpenShareInvite && (
            <button
              type="button"
              onClick={onOpenShareInvite}
              className="px-2 py-1 bg-surface-container hover:bg-surface-container-high text-primary border border-border-strong rounded-lg text-xs font-bold transition flex items-center gap-1 active:scale-95 cursor-pointer"
               title={str('Share Group Invite Code', 'Gabana koodi y’ekibiina')}
            >
              <span className="material-symbols-outlined text-[15px] text-secondary">share</span>
              <span>{t.topBar.inviteBtn}</span>
            </button>
          )}

          {onOpenGroupModal && (
            <button
              type="button"
              onClick={() => onOpenGroupModal('register')}
              className="px-2 py-1 bg-primary text-white hover:bg-primary/90 rounded-lg text-xs font-bold transition flex items-center gap-1 active:scale-95 cursor-pointer shadow-xs"
               title={str('Onboard or register another savings group', 'Wandiika ekibiina ekirala')}
            >
              <span className="material-symbols-outlined text-[15px]">add_business</span>
              <span>+ {language === 'LU' ? 'Kyusa' : t.home.switchGroup.split(' ')[0]}</span>
            </button>
          )}
        </div>
      </section>

      {/* Active User Account & Testing Persona Strip */}
      <section
         aria-label={str('Active Account Profile', 'Akawunti ekozesebwa')}
        className="rounded-xl bg-surface-card border border-border-strong p-3 shadow-sm flex items-center justify-between gap-3"
      >
        <div className="flex items-center gap-2.5 overflow-hidden">
          <div
            className={`w-10 h-10 rounded-full ${
              currentUser?.avatarBg || 'bg-emerald-700'
            } text-white flex items-center justify-center font-bold text-sm shrink-0 shadow-sm border border-white/20`}
          >
             {currentUser?.avatarInitials || '?'}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-bold text-xs text-primary truncate">
                 {currentUser?.name || str('Group secretary', 'Lwa Muwandiisi w’ekibiina')}
               </span>
               <span className="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold bg-surface-container border text-text-muted">
                 {currentUser?.memberNo ? `#${currentUser.memberNo}` : str('EXEC', 'MUKUNGU')}
              </span>
            </div>
            <p className="text-[11px] text-text-muted truncate">
               {displayRoleTitle}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenAccountModal}
          className="px-2.5 py-1.5 bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 rounded-lg text-xs font-bold shrink-0 transition flex items-center gap-1 active:scale-95"
           title={str('Switch to another seeded test account', 'Kyusa ku akawunti endala ey’okugezesa')}
        >
          <span className="material-symbols-outlined text-[16px]">switch_account</span>
           <span>{str(t.home.switchGroup, 'Kyusa ekibiina')}</span>
        </button>
      </section>

      {/* Pending Approvals Banner */}
      {pendingApprovalsCount > 0 && (
        <section
           aria-label={str('Approvals Alert', 'Ebirindirira okukkirizibwa')}
          className="rounded-lg bg-status-warn-bg border border-[#FDE68A] p-3 shadow-[0px_1px_3px_rgba(0,0,0,0.04)]"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <span className="material-symbols-outlined text-status-warn-tx text-[22px] shrink-0 mt-0.5">
                warning
              </span>
              <div>
                <p className="text-body-sm-bold font-body-sm-bold text-status-warn-tx">
                   {pendingApprovalsCount} {str(t.home.pendingApprovals, 'Ebirindirira okukkirizibwa')}
                </p>
                <p className="text-body-sm font-body-sm text-status-warn-tx font-num">
                   {str(t.home.queueTotal, 'Omugatte gw’ebirindirira:')}{' '}
                  <span className="font-mono text-currency-sm font-semibold">
                    UGX {formatUGX(queueTotal)}
                  </span>
                </p>
              </div>
            </div>
            <button
              onClick={() => onNavigate('approvals')}
              className="min-h-[44px] inline-flex items-center text-label-md font-label-md text-status-warn-tx font-bold underline hover:opacity-80 shrink-0"
              type="button"
            >
               {str(t.home.reviewQueue, 'Kebera ebirindirira')} →
            </button>
          </div>
        </section>
      )}

      {/* Hero Card: Group Vault Status */}
      <section
         aria-label={str('Vault Balances', 'Balansi z’ensawo')}
        className="bg-primary-container text-white rounded-xl p-5 shadow-[0px_4px_12px_rgba(11,61,46,0.18)] relative overflow-hidden"
      >
        {/* Background Utilitarian Pattern Accent */}
        <div className="absolute -right-8 -bottom-8 opacity-5 pointer-events-none">
          <span className="material-symbols-outlined text-[160px]">account_balance</span>
        </div>

        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary-fixed text-[20px]">
              lock_clock
            </span>
            <span className="text-label-md font-label-md text-primary-fixed uppercase tracking-wider font-semibold text-xs">
               {str(t.home.vaultStatus, 'Embeera y’ebokisi')}
            </span>
          </div>
          {/* Badge: next meeting number (computed, never a guessed date) */}
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-card/15 border border-white/20 text-white font-label-sm text-xs">
            <span className="w-2 h-2 rounded-full bg-secondary-fixed animate-pulse" />
             <span>{language === 'LU' ? `Olukiiko #${recentMeetingsCount + 1}` : t.home.meetingNumber(recentMeetingsCount + 1)}</span>
          </div>
        </div>

        {/* Box Cash (Primary Hero Number) */}
        <div className="mb-5">
          <span className="text-label-sm font-label-sm text-[#c0c8c3] block mb-1">
            {str(t.home.boxCashBalance, 'Ssente mu ebokisi')}
          </span>
          <div className="flex items-baseline gap-1.5">
            <span className="text-currency-md font-currency-md text-primary-fixed-dim font-bold font-mono">
              UGX
            </span>
            <span className="font-mono text-currency-display font-bold tracking-tight text-white text-[28px] leading-9">
              {formatUGX(boxCashBalance)}
            </span>
          </div>
        </div>

        {/* 2-Tier Sub-Funds Split Grid */}
        <div className="grid grid-cols-2 gap-3 pt-4 border-t border-white/15">
          <div className="bg-white/5 rounded-lg p-2.5 border border-white/10">
            <div className="flex items-center gap-1 text-[#c0c8c3] mb-1">
              <span className="material-symbols-outlined text-[16px]">payments</span>
               <span className="text-label-sm font-label-sm text-xs">{str(t.home.loanFund, 'Ssente z’amabanja')}</span>
            </div>
            <p className="font-mono text-currency-md font-bold text-white">
              UGX {formatUGX(loanFundBalance)}
            </p>
             <p className="text-[11px] text-primary-fixed mt-0.5">{str(t.home.activeCapital, 'Ssente eziri mu mabanja')}</p>
          </div>

          <div className="bg-white/5 rounded-lg p-2.5 border border-white/10">
            <div className="flex items-center gap-1 text-[#c0c8c3] mb-1">
              <span className="material-symbols-outlined text-[16px]">health_and_safety</span>
               <span className="text-label-sm font-label-sm text-xs">{str(t.home.welfareFund, 'Ssente z’obuyambi')}</span>
            </div>
            <p className="font-mono text-currency-md font-bold text-white">
              UGX {formatUGX(welfareFundBalance)}
            </p>
             <p className="text-[11px] text-primary-fixed mt-0.5">{str(t.home.emergencyBuffer, 'Ssente z’ebizibu eby’amangu')}</p>
          </div>
        </div>
      </section>

      {/*
        QUICK ACTIONS, ABOVE THE FOLD.
        The four things a treasurer actually does during a meeting were a
        2-column grid lower down the page, behind the balance card, the fund
        split and the locations card. On a 5-inch phone that is a scroll and a
        hunt, while a meeting is in progress and 30 people are waiting. One
        row of four 64px tiles directly under the balance answers that.
        Icons are already in the self-hosted subset, so this costs no bytes.
      */}
      <section
        aria-label={str('During the meeting', 'Mu lukiiko')}
        className="grid grid-cols-4 gap-2"
      >
        {[
          { id: 'meeting_wizard' as ScreenId, icon: 'play_circle', label: t.home.startMeetingShort, labelLu: 'Olukiiko' },
          { id: 'member_passbook' as ScreenId, icon: 'payments', label: t.home.recordRepayment, labelLu: 'Amabanja agasasuddwa' },
          { id: 'new_loan' as ScreenId, icon: 'real_estate_agent', label: t.home.newLoan, labelLu: 'Ebbanja' },
          { id: 'welfare_fund' as ScreenId, icon: 'emergency', label: t.home.welfareGrant, labelLu: 'Obuyambi' },
        ].map((a) => (
          <button
            key={a.id}
            type="button"
            onClick={() => onNavigate(a.id)}
            className="min-h-[64px] flex flex-col items-center justify-center gap-1 p-2 bg-surface-card border border-border-line rounded-lg hover:border-primary active:bg-surface-container transition-colors shadow-[0px_1px_3px_rgba(0,0,0,0.05)]"
          >
            <span className="material-symbols-outlined text-[22px] text-primary" aria-hidden="true">
              {a.icon}
            </span>
            <span className="text-[11px] text-on-surface text-center leading-tight line-clamp-2">
              {str(a.label, a.labelLu)}
            </span>
          </button>
        ))}
      </section>

      {/* Where money sits: box cash vs MoMo float vs bank + audited moves */}
      <FundLocationsCard
        cash={boxCashBalance}
        momo={momoBalance}
        bank={bankBalance}
        recentTransfers={fundTransfers}
        language={language}
        onTransfer={onTransferFunds}
        canMoveFloat={canMoveFloat}
      />
      {!isMember && onTransferFunds && !canMoveFloat && (
        <p className="text-[11px] text-status-warn-tx bg-status-warn-bg border border-status-warn-tx/30 rounded-xl p-2.5 font-bold">
          {str(
            'Moving the group money is for the officer who holds the box key. Ask them, or ask an officer to change your role.',
            'Okutambuza ssente z’ekibiina kwa mukwasi wa kisumuluzo ky’ebokisi. Mubuuze, oba saba omukungu akyuse ekifo kyo.'
          )}
        </p>
      )}

      {/* Operating Cycle Status Card */}
      <section
         aria-label={str('Cycle Progress', 'Enziringana we etuuse')}
        className="bg-surface-card rounded-[14px] border border-border-line p-4 shadow-[0px_1px_3px_rgba(0,0,0,0.08)]"
      >
        <div className="flex items-center justify-between pb-3 border-b border-border-line">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-headline-sm font-headline-sm text-on-surface font-bold">
                 {str(t.home.cycleProgress, 'Enziringana we etuuse')} {cycle}
              </h2>
              <span className="px-2 py-0.5 rounded text-label-sm font-label-sm bg-status-ok-bg text-status-ok-tx font-semibold text-xs">
                 {str(t.home.activeStatus, 'Gutambula')}
              </span>
            </div>
            <p className="text-body-sm font-body-sm text-text-muted mt-0.5 text-xs">
               {language === 'LU' ? `Omwezi ${cycleMonth} ku ${totalCycleMonths} • Olukiiko lw’okugabana` : t.home.cycleMonths(cycleMonth, totalCycleMonths)}
            </p>
          </div>
          <span className="font-mono text-currency-md font-bold text-primary">{cyclePct}%</span>
        </div>

        {/* Linear Progress Bar */}
        <div className="w-full bg-border-line rounded-full h-2.5 my-3 overflow-hidden">
          <div className="bg-secondary h-2.5 rounded-full" style={{ width: `${cyclePct}%` }} />
        </div>

        {/* Cycle Financial Metrics Grid (all computed from live state) */}
        <div className="grid grid-cols-3 gap-2 pt-1 text-left">
          <div className="bg-canvas-bg rounded-lg p-2 border border-border-line">
            <span className="text-[11px] font-medium text-text-muted block">{str(t.home.sharePrice, 'Omuwendo gw’omugabo')}</span>
            <span className="font-mono text-currency-sm font-bold text-on-surface">UGX {formatUGX(sharePrice)}</span>
          </div>
          <div className="bg-canvas-bg rounded-lg p-2 border border-border-line">
            <span className="text-[11px] font-medium text-text-muted block">{str(t.home.totalShares, 'Emigabo gyonna')}</span>
            <span className="font-mono text-currency-sm font-bold text-on-surface">
              {totalShares.toLocaleString()} {language === 'LU' ? 'emigabo' : 'shares'}
            </span>
          </div>
          <div className="bg-canvas-bg rounded-lg p-2 border border-border-line">
            <span className="text-[11px] font-medium text-text-muted block">{str(t.home.membersLabel, 'Bammemba')}</span>
            <span className="font-mono text-currency-sm font-bold text-on-surface">{formatUGX(totalMembersCount)}</span>
          </div>
        </div>
      </section>

      {/* What came in, over a period the treasurer chooses.
          These figures come from the sealed-meeting history, so switching the
          period re-sums real records. Before that history existed the app had
          only a counter, and any period answer here would have been invented. */}
      <section
        aria-label={str('Savings over a chosen period', 'Eby’okutereka mu kiseera ky’olonze')}
        className="bg-surface-card rounded-[14px] border border-border-line p-4 shadow-[0px_1px_3px_rgba(0,0,0,0.08)] space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-headline-sm font-headline-sm text-on-surface font-bold">
            {str('Savings over time', 'Eby’okutereka okuyita mu biseera')}
          </h2>
        </div>

        <div role="group" aria-label={str('Choose a period', 'Londa ekiseera')} className="grid grid-cols-4 gap-1.5">
          {PERIODS.map((p) => (
            <button
              key={p.key}
              type="button"
              aria-pressed={period === p.key}
              onClick={() => setPeriod(p.key)}
              className={`min-h-[44px] px-1.5 rounded-lg text-[11px] font-bold leading-tight transition-colors ${
                period === p.key
                  ? 'bg-primary text-white'
                  : 'bg-surface-container text-primary border border-border-line active:bg-surface-container-high'
              }`}
            >
              {t.home[p.labelKey]}
            </button>
          ))}
        </div>

        {meetings.length === 0 ? (
          <p className="text-xs text-text-muted">
            {t.home.noMeetingsYet}{' '}
            {str(
              'Meetings are recorded from now on.',
              'Enkiiko ziwandiikibwa okuva kati.'
            )}
          </p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2">
              <div className="bg-canvas-bg rounded-lg p-2.5 border border-border-line">
                <span className="text-[11px] text-text-muted block">{t.home.meetingsHeld}</span>
                <span className="font-mono font-currency-sm font-bold text-on-surface text-lg">
                  {periodTotals.meetings}
                </span>
              </div>
              <div className="bg-canvas-bg rounded-lg p-2.5 border border-border-line">
                <span className="text-[11px] text-text-muted block">{t.home.countedInBox}</span>
                <span className="font-mono font-currency-sm font-bold text-on-surface text-lg">
                  <span className="text-[11px] align-top mr-0.5">UGX</span>
                  {formatUGX(periodTotals.countedCash)}
                </span>
              </div>
            </div>
            {periodTotals.mismatched > 0 && (
              <p className="flex items-start gap-1.5 text-[11px] font-bold text-status-warn-tx bg-status-warn-bg border border-status-warn-tx/30 rounded-lg p-2">
                <span className="material-symbols-outlined text-[14px] shrink-0" aria-hidden="true">
                  warning
                </span>
                <span>
                  {periodTotals.mismatched} {t.home.boxesMismatch}
                </span>
              </p>
            )}
            {periodTotals.meetingsWithIncome > 0 && (
              <div className="border-t border-border-line pt-2.5 space-y-1.5">
                <p className="text-[11px] font-bold text-on-surface">{t.home.incomeTitle}</p>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1">
                  {(
                    [
                      ['incomeSavings', periodTotals.income.savings],
                      ['incomeWelfare', periodTotals.income.welfare],
                      ['incomeRepayments', periodTotals.income.repayments],
                      ['incomeFines', periodTotals.income.fines],
                      ['incomeSales', periodTotals.income.sales],
                    ] as const
                  )
                    .filter(([, amount]) => amount > 0)
                    .map(([key, amount]) => (
                      <div key={key} className="flex items-baseline justify-between gap-2 min-w-0">
                        <span className="text-[11px] text-text-muted truncate">{t.home[key]}</span>
                        <span className="font-mono text-[11px] font-bold text-on-surface shrink-0">
                          {formatUGX(amount)}
                        </span>
                      </div>
                    ))}
                </div>
              </div>
            )}
            <p className="text-[11px] text-text-muted">
              {period === 'all'
                ? str('Since the group started recording meetings.', 'Okuva ekibiina lwe kyatandika okuwandiika enkiiko.')
                : str('Counted cash in the metal box over this period.', 'Ssente enkalu ezaabalibwa mu ebokisi mu kiseera kino.')}
            </p>
          </>
        )}
      </section>

      {!isMember && (
        <>
          {/* Quick Actions Grid (Strict 2-Column Utilitarian Layout) */}
          <section aria-label={str('Group Operations', 'Emirimu gy’ekibiina')}>
            <h2 className="text-label-md font-label-md font-bold text-on-surface mb-2.5 px-0.5">
               {str(t.home.fieldActions, 'Emirimu gy’ekibiina')}
            </h2>
            <div className="grid grid-cols-2 gap-3">
              {/* Start Meeting: Primary Accent Action */}
              <button
                onClick={() => onNavigate('meeting_wizard')}
                className="col-span-2 min-h-[56px] w-full flex items-center justify-between px-4 py-3 bg-secondary hover:bg-primary text-white rounded-lg font-body-sm-bold text-body-sm-bold shadow-[0px_1px_3px_rgba(0,0,0,0.08)] active:scale-[0.99] transition-all"
                type="button"
              >
                <div className="flex items-center gap-3">
                  <span className="material-symbols-outlined text-[24px]">play_circle</span>
                  <div className="text-left">
                    <span className="block text-body-lg-bold font-body-lg-bold leading-tight font-bold">
                       {str(t.home.startMeeting, 'Tandika olukiiko lwa wiiki')}
                    </span>
                    <span className="text-label-sm font-label-sm text-white/80 font-normal text-xs">
                       {str(t.home.startMeetingSub, 'Abaliwo n’okubala ssente')}
                    </span>
                  </div>
                </div>
                <span className="material-symbols-outlined text-[22px]">arrow_forward</span>
              </button>

              {/* Record Repayment */}
              <button
                onClick={() => onNavigate('member_passbook')}
                className="min-h-[56px] flex items-center gap-3 p-3 bg-surface-card border border-border-line rounded-lg hover:border-primary text-left active:bg-surface-container transition-colors shadow-[0px_1px_3px_rgba(0,0,0,0.05)]"
                type="button"
              >
                <div className="w-10 h-10 rounded-lg bg-surface-container flex items-center justify-center text-primary shrink-0">
                  <span className="material-symbols-outlined text-[22px]">payments</span>
                </div>
                <div>
                  <p className="text-body-sm-bold font-body-sm-bold text-on-surface leading-snug font-bold">
                     {str(t.home.recordRepayment, 'Wandiika okusasula')}
                  </p>
                   <p className="text-label-sm font-label-sm text-text-muted text-xs">{str(t.home.recordRepaymentSub, 'Amabanja n’amagoba ga buli mwezi')}</p>
                </div>
              </button>

              {/* New Loan Request */}
              <button
                onClick={() => onNavigate('new_loan')}
                className="min-h-[56px] flex items-center gap-3 p-3 bg-surface-card border border-border-line rounded-lg hover:border-primary text-left active:bg-surface-container transition-colors shadow-[0px_1px_3px_rgba(0,0,0,0.05)]"
                type="button"
              >
                <div className="w-10 h-10 rounded-lg bg-surface-container flex items-center justify-center text-primary shrink-0">
                  <span className="material-symbols-outlined text-[22px]">real_estate_agent</span>
                </div>
                <div>
                  <p className="text-body-sm-bold font-body-sm-bold text-on-surface leading-snug font-bold">
                     {str(t.home.newLoan, 'Saba ebbanja')}
                  </p>
                   <p className="text-label-sm font-label-sm text-text-muted text-xs">{str(t.home.newLoanSub, 'Foomu y’okusaba ebbanja n’okukebera mmemba')}</p>
                </div>
              </button>

              {/* Emergency Grant */}
              <button
                onClick={() => onNavigate('welfare_fund')}
                className="min-h-[56px] flex items-center gap-3 p-3 bg-surface-card border border-border-line rounded-lg hover:border-primary text-left active:bg-surface-container transition-colors shadow-[0px_1px_3px_rgba(0,0,0,0.05)]"
                type="button"
              >
                <div className="w-10 h-10 rounded-lg bg-surface-container flex items-center justify-center text-primary shrink-0">
                  <span className="material-symbols-outlined text-[22px]">emergency</span>
                </div>
                <div>
                  <p className="text-body-sm-bold font-body-sm-bold text-on-surface leading-snug font-bold">
                     {str(t.home.welfareGrant, 'Wa obuyambi')}
                  </p>
                   <p className="text-label-sm font-label-sm text-text-muted text-xs">{str(t.home.welfareGrantSub, 'Obuyambi eri mmemba ali mu buzibu')}</p>
                </div>
              </button>

              {/* Share Purchase / Passbook */}
              <button
                onClick={() => onNavigate('member_passbook')}
                className="min-h-[56px] flex items-center gap-3 p-3 bg-surface-card border border-border-line rounded-lg hover:border-primary text-left active:bg-surface-container transition-colors shadow-[0px_1px_3px_rgba(0,0,0,0.05)]"
                type="button"
              >
                <div className="w-10 h-10 rounded-lg bg-surface-container flex items-center justify-center text-primary shrink-0">
                  <span className="material-symbols-outlined text-[22px]">receipt_long</span>
                </div>
                <div>
                  <p className="text-body-sm-bold font-body-sm-bold text-on-surface leading-snug font-bold">
                     {str(t.home.buyShares, 'Gula emigabo')}
                  </p>
                   <p className="text-label-sm font-label-sm text-text-muted text-xs">{str(t.home.buySharesSub, 'Gula emigabo era okube sitampu')}</p>
                </div>
              </button>

              {/* Backup & Audit Center (Full Span) */}
              <button
                onClick={() => onNavigate('backup')}
                className="col-span-2 min-h-[52px] flex items-center justify-between p-3.5 bg-status-ok-bg/40 border-2 border-secondary/60 rounded-lg hover:border-secondary text-left active:scale-[0.99] transition shadow-[0px_1px_3px_rgba(0,0,0,0.04)]"
                type="button"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-secondary text-white flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[22px]">cloud_sync</span>
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-body-sm-bold font-body-sm-bold text-primary font-bold">
                         {str(t.home.backupAudit, 'Backup n’okukebera')}
                      </span>
                      <span className="px-1.5 py-0.2 rounded bg-secondary text-white text-[10px] font-mono font-bold">
                         {str('SYNC', 'WEEREZA')}
                      </span>
                    </div>
                    <p className="text-label-sm font-label-sm text-text-muted text-xs">
                       {str(t.home.backupAuditSub, 'Wanula kkopi y’ebiwandiiko ku ssimu oba gigabane')}
                    </p>
                  </div>
                </div>
                <span className="material-symbols-outlined text-secondary text-[20px]">
                  chevron_right
                </span>
              </button>
            </div>
          </section>
        </>
      )}

      {/* Recent Meetings Section */}
      <section aria-label={str('Meeting Audits', 'Okukebera enkiiko')} className="space-y-2">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="text-label-md font-label-md font-bold text-on-surface">
             {str(t.home.recentActivity, 'Ebyakakolebwa')}
          </h2>
          {!isMember && (
            <button
              onClick={() => onNavigate('audio_broadcast')}
              className="text-label-sm font-label-sm text-primary font-semibold hover:underline"
            >
               {str('Broadcasts & All Meetings', 'Amaloboozi n’enkiiko zonna')}
            </button>
          )}
        </div>

        <div className="bg-surface-card rounded-xl border border-border-line p-4 shadow-[0px_1px_3px_rgba(0,0,0,0.08)]">
          {recentMeetingsCount === 0 ? (
            <div className="text-center space-y-2 py-2">
              <p className="text-sm font-bold text-primary">
                 {str('No meetings yet — start the first one', 'Tewannabaawo lukiiko — tandika olusooka')}
              </p>
              <button
                type="button"
                onClick={() => onNavigate('meeting_wizard')}
                className="px-5 min-h-[48px] bg-secondary text-white rounded-lg font-bold text-sm active:scale-[0.99]"
              >
                 {str(t.home.startMeeting, 'Tandika olukiiko lwa wiiki')}
              </button>
            </div>
          ) : (
          <>
          <div className="flex items-start justify-between pb-3 border-b border-border-line">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-headline-sm font-headline-sm font-bold text-on-surface">
                   {language === 'LU' ? `Olukiiko #${recentMeetingsCount}` : t.home.meetingNumber(recentMeetingsCount)}
                </span>
                <span className="inline-flex items-center px-2 py-0.5 rounded text-label-sm font-label-sm font-semibold bg-status-ok-bg text-status-ok-tx text-xs">
                   {str(t.home.closedReconciled, 'Luggaddwa era ssente zikwatagana')}
                </span>
              </div>
            </div>
            <span className="material-symbols-outlined text-text-muted text-[20px]">
              verified
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 py-3">
            <div>
              <span className="text-label-sm font-label-sm text-text-muted block text-xs">
                 {str(t.home.boxNow, 'Ssente mu ebokisi')}
              </span>
              <span className="font-mono text-currency-md font-bold text-on-surface">
                UGX {formatUGX(boxCashBalance)}
              </span>
            </div>
            <div>
              <span className="text-label-sm font-label-sm text-text-muted block text-xs">
                 {str(t.home.membersLabel, 'Bammemba')}
              </span>
              <span className="font-mono text-currency-md font-bold text-on-surface">
                {formatUGX(totalMembersCount)}
              </span>
            </div>
          </div>

          {!isMember && (
            <div className="pt-2">
              <button
                onClick={() => onNavigate('audio_broadcast')}
                className="w-full min-h-[44px] flex items-center justify-center gap-2 bg-surface-container-low hover:bg-surface-container border border-border-strong text-primary rounded-lg text-body-sm-bold font-body-sm-bold transition-colors text-xs font-semibold"
                type="button"
              >
                <span className="material-symbols-outlined text-[18px]">description</span>
                 <span>{str(t.home.viewMinutes, 'Laba ebiwandiiko')}</span>
              </button>
            </div>
          )}
          </>
          )}
        </div>
      </section>
    </main>
  );
};
