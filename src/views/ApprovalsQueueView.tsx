import React, { useState } from 'react';
import { ApprovalItem, Language, Member, UserAccount } from '../types';
import { isSameOfficer } from '../utils/dualApproval';
import { estimateMoMoFee, netAfterFee } from '../utils/momoFees';
import { findMemberPhoto } from '../utils/photo';
import { MemberAvatar } from '../components/MemberAvatar';
import { ApprovalsKeyModal } from '../components/ApprovalsKeyModal';
import { PromptDialog } from '../components/ConfirmDialog';
import { KeyStepper } from '../components/KeyStepper';
import { smsHref, waHref } from '../utils/smsReminders';

export interface ApprovalCodeResult {
  code: string;
  phone: string;
  officerName: string;
  expiresAt?: string;
}

interface ApprovalsQueueViewProps {
  approvals: ApprovalItem[];
  /** Returns an error message, or null when the key turned. */
  onApprove: (id: string, payoutMethod?: string, key?: { officerId: string; pin: string }) => string | null | Promise<string | null>;
  onRequestApprovalCode: (id: string, officerId: string) => Promise<ApprovalCodeResult | null>;
  onApproveWithCode: (id: string, code: string, payoutMethod?: string) => Promise<string | null>;
  onConfirmPayout: (id: string, method?: string) => string | null;
  onReject: (id: string, reason?: string) => void;
  dualAuth?: boolean;
  currentUserName?: string;
  /** Member directory for face photos (low-literacy verification). */
  members?: Member[];
  /** Accounts allowed to turn keys (verified by their own PIN). */
  officers?: UserAccount[];
  loanFundBalance?: number;
  welfareFundBalance?: number;
  boxCashBalance?: number;
  momoBalance?: number;
  language?: Language;
}

export const ApprovalsQueueView: React.FC<ApprovalsQueueViewProps> = ({
  approvals,
  onApprove,
  onRequestApprovalCode,
  onApproveWithCode,
  onConfirmPayout,
  onReject,
  dualAuth,
  currentUserName = '',
  members = [],
  officers = [],
  loanFundBalance = 0,
  welfareFundBalance = 0,
  boxCashBalance = 0,
  momoBalance = 0,
  language = 'EN',
}) => {
  const str = (en: string, lu: string) => (language === 'LU' ? lu : en);
  const [filter, setFilter] = useState<'all' | 'vsla_loan' | 'savings_withdrawal' | 'welfare_grant'>('all');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<{ id: string; name: string } | null>(null);
  const [payoutMethods, setPayoutMethods] = useState<Record<string, string>>({});
  const [keyTargetId, setKeyTargetId] = useState<string | null>(null);
  const [codeTargetId, setCodeTargetId] = useState<string | null>(null);
  const [codeInfo, setCodeInfo] = useState<ApprovalCodeResult | null>(null);
  const [codeInput, setCodeInput] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);
  const [codeBusyId, setCodeBusyId] = useState<string | null>(null);
  const [payoutError, setPayoutError] = useState<string | null>(null);

  // Most groups hold their money in the box, so offer mobile money only when
  // the mobile-money balance can actually cover the payment.
  const payoutFor = (item: ApprovalItem) =>
    payoutMethods[item.id] ||
    (momoBalance >= item.amount ? item.provider || (item.type === 'welfare_grant' ? 'Cash' : 'MTN') : 'Cash');
  const welfareAvailabilityLabel = (item: ApprovalItem) =>
    (item.welfareAvailable ?? welfareFundBalance) >= item.amount
      ? str('Available', 'Ziriwo')
      : str('Too low', 'Tezimala');
  const payoutLabel = (method: string) => (method === 'Cash' ? str('Cash', 'Ssente enkalu') : method);
  const feeText = (amount: number, network: 'MTN' | 'Airtel' | 'Cash') => {
    if (network === 'Cash') return str('Cash handover — no fee.', 'Okukwasa ssente enkalu — tewali kisale.');
    const fee = estimateMoMoFee(amount, network);
    const net = netAfterFee(amount, network);
    return str(
      `Est. ${network} fee ~UGX ${fee.toLocaleString()} · member receives ~UGX ${net.toLocaleString()}. Cash = 0 fee.`,
      `Ekisale kya ${network} kiteeberezebwa ku UGX ${fee.toLocaleString()} · mmemba afuna nga UGX ${net.toLocaleString()}. Ssente enkalu = tewali kisale.`
    );
  };

  const termLabel = (term: string) => {
    if (language !== 'LU') return term;
    const match = /^(\d+)\s+months?$/.exec(term);
    return match ? `${match[1]} ${match[1] === '1' ? 'mwezi' : 'emyezi'}` : term;
  };

  const decisionDate = (value: string) => {
    const date = new Date(value);
    if (language === 'LU') {
      return `${date.getDate()}/${date.getMonth() + 1}/${date.getFullYear()}`;
    }
    return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  };

  const photoFor = (item: ApprovalItem) => findMemberPhoto(members, item.memberNo, item.memberName);
  const memberFor = (item: ApprovalItem) => members.find((member) => member.no === item.memberNo || member.name === item.memberName);
  const loanMember = (item: ApprovalItem) => memberFor(item);
  const loanIsCurrentlyEligible = (item: ApprovalItem) => {
    const member = loanMember(item);
    const maxBorrowable = member?.maxBorrowLimit ?? item.maxBorrowable ?? 0;
    const payout = payoutFor(item);
    const payoutBalance = payout === 'Cash' ? boxCashBalance : momoBalance;
    return !!member && (member.loanBalance || 0) <= 0 && maxBorrowable >= item.amount && loanFundBalance >= item.amount && payoutBalance >= item.amount;
  };

  const filteredApprovals = approvals.filter((app) => {
    if (app.status !== 'pending') return false;
    if (filter === 'all') return true;
    return app.type === filter;
  });

  const pendingCount = approvals.filter((a) => a.status === 'pending').length;
  const loanCount = approvals.filter((a) => a.type === 'vsla_loan' && a.status === 'pending').length;
  const withdrawalCount = approvals.filter((a) => a.type === 'savings_withdrawal' && a.status === 'pending').length;
  const welfareCount = approvals.filter((a) => a.type === 'welfare_grant' && a.status === 'pending').length;
  const sumBy = (t: ApprovalItem['type']) =>
    approvals.filter((a) => a.type === t && a.status === 'pending').reduce((s, a) => s + a.amount, 0);
  const loanTotal = sumBy('vsla_loan');
  const withdrawalTotal = sumBy('savings_withdrawal');
  const welfareTotal = sumBy('welfare_grant');
  const queueTotal = loanTotal + withdrawalTotal + welfareTotal;

  const handleAction = (id: string, action: 'approve' | 'reject', name: string) => {
    if (action === 'approve') {
      // Key ceremony: the officer holding the phone proves who they are.
      setKeyTargetId(id);
    } else {
      setRejectTarget({ id, name });
    }
  };

  const keyTarget = approvals.find((a) => a.id === keyTargetId) || null;
  const codeTarget = approvals.find((a) => a.id === codeTargetId) || null;

  const handleKeyConfirm = async (officerId: string, pin: string): Promise<string | null> => {
    if (!keyTarget) return str('Request expired. Close it and try again.', 'Okusaba kuweddeko. Kuggalawo ogezeeko nate.');
    const method = payoutFor(keyTarget);
    const wasSecondKey = !!keyTarget.firstApprovedBy;
    const err = await onApprove(keyTarget.id, method, { officerId, pin });
    if (err) return err;
    setKeyTargetId(null);
    showToast(
      str(
        wasSecondKey
          ? `Key 2/2 approved — confirm the ${method} payout for ${keyTarget.memberName}.`
          : `Key 1/2 recorded for ${keyTarget.memberName} — a different officer must turn key 2/2.`,
        wasSecondKey ? `Ekisumuluzo 2/2 kikkirizza — kakasa okusasula ${keyTarget.memberName} mu ${payoutLabel(method)}.` : `Ekisumuluzo 1/2 kiwandiikiddwa ku kya ${keyTarget.memberName} — omukungu omulala y’alina okukozesa ekisumuluzo 2/2.`
      )
    );
    return null;
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const requestCode = async (item: ApprovalItem, officerId: string) => {
    setCodeError(null);
    setCodeBusyId(item.id);
    try {
      const result = await onRequestApprovalCode(item.id, officerId);
      if (!result) {
        setCodeError(str('Could not create an approval code.', 'Tekisobose kukola koodi ya kukkiriza.'));
        return;
      }
      setCodeTargetId(item.id);
      setCodeInfo(result);
      setCodeInput('');
    } finally {
      setCodeBusyId(null);
    }
  };

  const submitCode = async (item: ApprovalItem) => {
    setCodeError(null);
    setCodeBusyId(item.id);
    try {
      const error = await onApproveWithCode(item.id, codeInput.trim(), item.payoutMethod || item.provider || 'Cash');
      if (error) {
        setCodeError(error);
        return;
      }
      setCodeTargetId(null);
      setCodeInfo(null);
      setCodeInput('');
      showToast(str('Phone confirmation recorded as key 1/2.', 'Okukakasa kw’oku ssimu kuwandiikiddwa ng’ekisumuluzo 1/2.'));
    } finally {
      setCodeBusyId(null);
    }
  };

  const confirmPayout = (item: ApprovalItem) => {
    setPayoutError(null);
    const payoutMethod = item.payoutMethod || item.provider || 'Cash';
    const error = onConfirmPayout(item.id, payoutMethod);
    if (error) {
      setPayoutError(error);
      return;
    }
    showToast(
      str(
        `${item.memberName}'s ${item.payoutMethod || 'cash'} payout was confirmed.`,
        `Okusasula ${item.memberName} mu ${item.payoutMethod || 'cash'} kukakasiddwa.`
      )
    );
  };

  return (
    <main className="w-full max-w-lg mx-auto px-4 pt-4 flex-1 space-y-4 pb-12">
      {/* Toast */}
       {toastMessage && (
         <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-primary text-white text-xs px-4 py-2.5 rounded-lg shadow-xl flex items-center gap-2 border border-border-strong animate-in fade-in">
           <span className="material-symbols-outlined text-secondary-fixed text-base">check_circle</span>
           <span>{toastMessage}</span>
         </div>
       )}
        {payoutError && <div className="bg-status-bad-bg border border-status-bad-tx/40 text-status-bad-tx text-xs font-bold rounded-lg p-3">{payoutError}</div>}
        {codeError && !codeTarget && <div className="bg-status-bad-bg border border-status-bad-tx/40 text-status-bad-tx text-xs font-bold rounded-lg p-3">{codeError}</div>}

      {/* STICKY QUEUE TITLE & RECONCILIATION SUMMARY BAR */}
      <div className="bg-surface-card border border-border-line rounded-xl p-4 shadow-[0px_1px_3px_rgba(0,0,0,0.08)] flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h1 className="text-headline-lg font-headline-lg text-primary tracking-tight font-bold">
              {str('Approvals Queue', 'Ebirindirira okukkirizibwa')}
            </h1>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-label-sm font-label-sm bg-status-warn-bg text-status-warn-tx font-semibold border border-amber-300 text-xs">
              <span className="material-symbols-outlined text-[14px]">pending</span>
              {pendingCount} {str('Pending', 'Birindirira')}
            </span>
          </div>
          <div className="text-right">
            <span className="text-label-sm font-label-sm text-text-muted block text-xs">
              {str('Queue Total', 'Omugatte gw’ebirindirira')}
            </span>
            <span className="font-mono text-currency-sm font-bold text-primary">
              UGX {queueTotal.toLocaleString('en-US')}
            </span>
          </div>
        </div>

        {/* Grouped counts + totals by type */}
        <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
          <div className="bg-canvas-bg border border-border-line rounded-lg p-2">
            <span className="block font-bold text-primary">{str('Loans', 'Amabanja')} · {loanCount}</span>
            <span className="font-mono text-text-muted">UGX {loanTotal.toLocaleString('en-US')}</span>
          </div>
          <div className="bg-canvas-bg border border-border-line rounded-lg p-2">
            <span className="block font-bold text-primary">{str('Withdrawals', 'Okuggyayo ssente')} · {withdrawalCount}</span>
            <span className="font-mono text-text-muted">UGX {withdrawalTotal.toLocaleString('en-US')}</span>
          </div>
          <div className="bg-canvas-bg border border-border-line rounded-lg p-2">
            <span className="block font-bold text-primary">{str('Welfare', 'Obuyambi')} · {welfareCount}</span>
            <span className="font-mono text-text-muted">UGX {welfareTotal.toLocaleString('en-US')}</span>
          </div>
        </div>

        {/* Security / Audit Banner */}
        <div className="bg-surface-container-low border border-border-line rounded-lg p-2.5 flex items-center gap-2">
          <span className="material-symbols-outlined text-primary text-[18px]">verified_user</span>
          <p className="text-label-sm font-label-sm text-text-muted leading-snug text-xs">
            {str(
              'Two-key rule: 2 DIFFERENT officers must approve. Each turns their key with their own PIN — hand the phone over.',
              'Etteeka ly’ebisumuluzo ebibiri: abakungu babiri AB’ENJAWULO balina okukkiriza. Buli omu akozesa PIN ye — essimu giwaayo.'
            )}
            {dualAuth
              ? str(' Sign-in is enforced. Every key is stamped with the officer’s name below.', ' Buli kisumuluzo kiwandiikibwako erinnya ly’omukungu wansi.')
              : str(' Single-device mode: switch account between key 1 and key 2.', ' Ku ssimu emu: kyusa akawunti wakati w’ekisumuluzo 1 n’ekya 2.')}
          </p>
        </div>
      </div>

      {/* HORIZONTAL FILTER TABS */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-4 px-4 no-scrollbar">
        <button
          onClick={() => setFilter('all')}
          className={`whitespace-nowrap px-3.5 py-2 rounded-lg text-label-md font-label-md font-semibold min-h-[44px] flex items-center gap-1.5 active:scale-95 transition-all text-xs ${
            filter === 'all'
              ? 'bg-primary text-white shadow-sm'
              : 'bg-surface-card text-text-muted hover:text-primary border border-border-line'
          }`}
          type="button"
        >
          <span>{str('All', 'Byonna')} ({pendingCount})</span>
        </button>

        <button
          onClick={() => setFilter('vsla_loan')}
          className={`whitespace-nowrap px-3.5 py-2 rounded-lg text-label-md font-label-md font-medium min-h-[44px] flex items-center gap-1.5 active:scale-95 transition-all text-xs ${
            filter === 'vsla_loan'
              ? 'bg-primary text-white shadow-sm'
              : 'bg-surface-card text-text-muted hover:text-primary border border-border-line'
          }`}
          type="button"
        >
          <span>{str('VSLA Loans', 'Amabanja ga VSLA')} ({loanCount})</span>
        </button>

        <button
          onClick={() => setFilter('savings_withdrawal')}
          className={`whitespace-nowrap px-3.5 py-2 rounded-lg text-label-md font-label-md font-medium min-h-[44px] flex items-center gap-1.5 active:scale-95 transition-all text-xs ${
            filter === 'savings_withdrawal'
              ? 'bg-primary text-white shadow-sm'
              : 'bg-surface-card text-text-muted hover:text-primary border border-border-line'
          }`}
          type="button"
        >
          <span>{str('Savings Withdrawals', 'Okuggyayo eby’okutereka')} ({withdrawalCount})</span>
        </button>

        <button
          onClick={() => setFilter('welfare_grant')}
          className={`whitespace-nowrap px-3.5 py-2 rounded-lg text-label-md font-label-md font-medium min-h-[44px] flex items-center gap-1.5 active:scale-95 transition-all text-xs ${
            filter === 'welfare_grant'
              ? 'bg-primary text-white shadow-sm'
              : 'bg-surface-card text-text-muted hover:text-primary border border-border-line'
          }`}
          type="button"
        >
          <span>{str('Welfare Grants', 'Obuyambi')} ({welfareCount})</span>
        </button>
      </div>

      {/* PENDING APPROVAL CARDS CONTAINER */}
      <div className="space-y-4">
        {filteredApprovals.length === 0 ? (
          <div className="bg-surface-card border border-border-line rounded-xl p-8 text-center space-y-2">
            <span className="material-symbols-outlined text-4xl text-secondary">
              check_circle
            </span>
            <h3 className="font-bold text-primary">{str('Queue All Cleared', 'Byonna biwedde')}</h3>
            <p className="text-xs text-text-muted">
              {str(
                'No pending approvals require an executive signature under this filter.',
                'Tewali kusaba kwa kika kino kulindirira mukono gwa mukungu.'
              )}
            </p>
          </div>
        ) : (
          filteredApprovals.map((item) => {
            if (item.type === 'vsla_loan') {
              return (
                <div
                  key={item.id}
                  className="bg-surface-card border border-border-line rounded-xl shadow-[0px_1px_3px_rgba(0,0,0,0.08)] overflow-hidden transition-all"
                >
                  <div className="bg-surface-container-low px-4 py-2.5 border-b border-border-line flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-label-sm font-semibold bg-primary text-primary-fixed border border-primary text-xs">
                        <span className="material-symbols-outlined text-[14px]">account_balance</span>
{str('VSLA Loan', 'Ebbanja lya VSLA')}
                      </span>
                      <span className="text-xs text-text-muted font-mono">{item.reqNumber}</span>
                    </div>
                    <span className="text-xs text-text-muted flex items-center gap-1">
                      <span className="material-symbols-outlined text-[14px]">schedule</span>
                      {item.timeText}
                    </span>
                  </div>

                  <div className="p-4 space-y-3.5">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2.5">
                        <MemberAvatar name={item.memberName} photoUrl={photoFor(item)} sizeClass="w-11 h-11 text-sm" />
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-headline-sm text-primary">
                              {item.memberName}
                            </span>
                            <span className="text-xs bg-border-line text-text-muted font-bold px-1.5 py-0.5 rounded">
                              {str('No.', 'Na.')} {item.memberNo}
                            </span>
                          </div>
                          {item.phone && (
                            <div className="flex items-center gap-1.5 mt-1 text-xs text-text-muted">
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-yellow-100 text-yellow-900 font-bold border border-yellow-300 text-[11px]">
                                {item.provider} MoMo
                              </span>
                              <span className="font-mono text-on-surface">{item.phone}</span>
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="text-xs text-text-muted block">{str('Initiator', 'Asabye')}</span>
                        <span className="text-xs font-semibold text-primary">{item.initiator}</span>
                       </div>
                       {item.purpose && <p className="text-[11px] text-text-muted mt-1">{str('Purpose:', 'Ensonga:')} {item.purpose}</p>}
                     </div>

                     <div className="bg-surface p-3 rounded-lg border border-border-line">
                      <div className="flex items-baseline justify-between">
                        <span className="text-xs text-text-muted">{str('Loan Principal', 'Omuwendo gw’ebbanja')}</span>
                        <div className="text-right">
                          <span className="font-mono text-currency-display text-primary leading-none text-xl font-bold">
                            UGX {item.amount.toLocaleString('en-US')}
                          </span>
                        </div>
                      </div>
                      <div className="mt-2 pt-2 border-t border-border-line flex items-center justify-between text-xs text-text-muted">
                        <span>
                          {str('Term:', 'Ebbanga:')} <strong className="text-primary">{termLabel(item.term)}</strong>
                        </span>
                        <span>
                          {str('Service Fee:', 'Ekisale:')}{' '}
                          <strong className="text-primary font-mono">
                            UGX {(item.serviceFee || 0).toLocaleString('en-US')}
                          </strong>
                        </span>
                      </div>
                    </div>

                    <details className={`rounded-lg border ${loanIsCurrentlyEligible(item) ? 'bg-status-ok-bg/40 border-emerald-200' : 'bg-status-warn-bg border-amber-200'}`}>
                      <summary className="p-3 flex items-center justify-between cursor-pointer list-none">
                        <span className={`flex items-center gap-1.5 text-xs font-semibold ${loanIsCurrentlyEligible(item) ? 'text-status-ok-tx' : 'text-status-warn-tx'}`}>
                          <span className="material-symbols-outlined text-[18px]">{loanIsCurrentlyEligible(item) ? 'check_circle' : 'warning'}</span>
                          {loanIsCurrentlyEligible(item)
                            ? str('Current checks pass', 'Byonna ebikeberebwa biri bulungi')
                            : str('Check before approving', 'Kebera nga tonnakkiriza')}
                        </span>
                        <span className={`text-xs font-bold px-2 py-0.5 rounded border ${loanIsCurrentlyEligible(item) ? 'bg-status-ok-bg text-status-ok-tx border-emerald-300' : 'bg-white text-status-warn-tx border-amber-300'}`}>
                          {loanIsCurrentlyEligible(item) ? str('PASS', 'BIYITA') : str('REVIEW', 'KEBERA')}
                        </span>
                      </summary>
                      <div className="px-3 pb-3 space-y-1.5">
                        <div className="text-xs text-on-surface grid grid-cols-2 gap-2 pt-1 border-t border-border-line">
                          <div>
                            <span className="block text-text-muted">{str('Live savings:', 'Eby’okutereka kati:')}</span>
                            <span className="font-mono font-semibold">UGX {(loanMember(item)?.sharesTotal ?? item.totalSavings ?? 0).toLocaleString('en-US')}</span>
                          </div>
                          <div>
                            <span className="block text-text-muted">{str('Loan fund available:', 'Ssente z’amabanja eziriwo:')}</span>
                            <span className="font-mono font-semibold">UGX {loanFundBalance.toLocaleString('en-US')}</span>
                          </div>
                        </div>
                        {!loanIsCurrentlyEligible(item) && (
                          <p className="text-[11px] font-bold text-status-warn-tx">{str('One or more current checks need attention before approval.', 'Waliwo ekyetaaga okukeberebwa nga tonnakkiriza.')}</p>
                        )}
                      </div>
                     </details>

                     {!dualAuth && (
                     <div className="rounded-lg border border-border-line bg-canvas-bg p-2.5 space-y-2">
                       <div className="flex items-center justify-between gap-2">
                         <span className="text-[11px] font-bold text-primary">{str('Approve from another phone', 'Kkiriza ng’okozesa essimu endala')}</span>
                         <button
                           type="button"
                            disabled={codeBusyId === item.id || officers.filter((officer) => officer.permissions.canApproveLoans).length === 0}
                            onClick={() => {
                              const officer = officers.find((candidate) => candidate.permissions.canApproveLoans);
                              if (officer) void requestCode(item, officer.id);
                            }}
                            className="min-h-[40px] px-3 rounded-lg bg-primary text-white text-[11px] font-bold disabled:opacity-40"
                          >
                            {codeBusyId === item.id ? str('Wait…', 'Linda…') : str('Get code', 'Funa koodi')}
                         </button>
                       </div>
                       {codeTarget?.id === item.id && codeInfo && (
                         <div className="space-y-2 border-t border-border-line pt-2">
                             <p className="text-[11px] text-text-muted">
                               {str(
                                 `Open a message to ${codeInfo.officerName} and send this code. It expires shortly${codeInfo.expiresAt ? ` at ${new Date(codeInfo.expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}.`,
                                 `Weereza ${codeInfo.officerName} koodi eno ku ssimu. Eggwaako mu bbanga ttono${codeInfo.expiresAt ? ` (ku ssaawa ${new Date(codeInfo.expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})` : ''}.`
                               )}
                             </p>
                           <p className="font-mono text-xl font-bold tracking-[0.35em] text-primary">{codeInfo.code}</p>
                           <div className="grid grid-cols-2 gap-1.5">
                             <a href={smsHref(codeInfo.phone, str(`Loan approval ${item.reqNumber}: enter code ${codeInfo.code} in the VSLA app.`, `Okukkiriza ebbanja ${item.reqNumber}: yingiza koodi ${codeInfo.code} mu App ya VSLA.`))} className="min-h-[40px] rounded-lg bg-primary-container text-white text-[11px] font-bold flex items-center justify-center gap-1">{str('SMS code', 'Koodi mu SMS')}</a>
                             <a href={waHref(codeInfo.phone, str(`Loan approval ${item.reqNumber}: enter code ${codeInfo.code} in the VSLA app.`, `Okukkiriza ebbanja ${item.reqNumber}: yingiza koodi ${codeInfo.code} mu App ya VSLA.`))} target="_blank" rel="noreferrer" className="min-h-[40px] rounded-lg bg-secondary text-white text-[11px] font-bold flex items-center justify-center gap-1">WhatsApp</a>
                           </div>
                           <div className="flex gap-1.5">
                             <input value={codeInput} onChange={(e) => setCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" placeholder={str('Enter code', 'Yingiza koodi')} aria-label={str('Approval code', 'Koodi y’okukkiriza')} className="flex-1 min-h-[40px] border border-border-line rounded-lg px-2 text-sm font-mono" />
                              <button type="button" disabled={codeBusyId === item.id} onClick={() => void submitCode(item)} className="min-h-[40px] px-3 rounded-lg bg-primary text-white text-[11px] font-bold disabled:opacity-40">{codeBusyId === item.id ? str('Wait…', 'Linda…') : str('Use code', 'Kozesa koodi')}</button>
                           </div>
                           {codeError && <p className="text-[11px] font-bold text-status-bad-tx">{codeError}</p>}
                         </div>
                       )}
                     </div>
                     )}
                     <KeyStepper firstBy={item.firstApprovedBy} language={language} />
                    {currentUserName && item.firstApprovedBy && isSameOfficer(item, currentUserName) && (
                      <p className="text-[11px] text-status-bad-tx bg-status-bad-bg border border-red-200 rounded-lg p-2">
                        {str(
                          'You turned key 1/2. A DIFFERENT officer must turn key 2/2 — switching account is required.',
                          'Okozesezza ekisumuluzo 1/2. Omukungu OMULALA y’alina okukozesa ekisumuluzo 2/2 — kyetaagisa okukyusa akawunti.'
                        )}
                      </p>
                    )}
                    <p className="text-[11px] text-text-muted bg-canvas-bg border border-border-line rounded-lg p-2">
                      {feeText(item.amount, (payoutFor(item) as 'MTN' | 'Airtel' | 'Cash') || 'Cash')}
                    </p>

                    <div className="flex items-center justify-between gap-2 bg-canvas-bg border border-border-line rounded-lg p-2.5">
                      <span className="text-[11px] font-bold text-primary uppercase">{str('Payout method', 'Engeri y’okusasula')}</span>
                      <div className="flex gap-1.5">
                        {(['MTN', 'Airtel', 'Cash'] as const).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setPayoutMethods((p) => ({ ...p, [item.id]: m }))}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border min-h-[36px] ${payoutFor(item) === m ? 'bg-primary text-white border-primary' : 'bg-white text-text-muted border-border-line'}`}
                          >
                            {payoutLabel(m)}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 pt-1">
                      <button
                        onClick={() => handleAction(item.id, 'reject', item.memberName)}
                        className="min-h-[56px] px-3 bg-status-bad-bg border-2 border-status-bad-tx text-status-bad-tx text-sm font-bold rounded-xl flex items-center justify-center gap-1.5 active:scale-95 transition-transform hover:bg-red-100"
                      >
                        <span className="material-symbols-outlined text-[18px]">close</span>
                        <span>{str('Reject', 'Gaana')}</span>
                      </button>
                      <button
                        onClick={() => handleAction(item.id, 'approve', item.memberName)}
                        className="min-h-[56px] px-3 bg-secondary hover:bg-primary-container text-white text-sm font-bold rounded-xl flex items-center justify-center gap-1.5 active:scale-95 transition-transform shadow-sm focus:ring-4 focus:ring-emerald-200"
                      >
                        <span className="material-symbols-outlined text-[18px]">key</span>
                        <span>{item.firstApprovedBy ? str('Turn key 2/2 — release', 'Kozesa ekisumuluzo 2/2 — ssente zifulume') : str('Turn key 1/2', 'Kozesa ekisumuluzo 1/2')} ({payoutLabel(payoutFor(item))})</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            }

            if (item.type === 'welfare_grant') {
              return (
                <div
                  key={item.id}
                  className="bg-surface-card border border-border-line rounded-xl shadow-[0px_1px_3px_rgba(0,0,0,0.08)] overflow-hidden transition-all"
                >
                  <div className="bg-surface-container-low px-4 py-2.5 border-b border-border-line flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-tertiary-container text-tertiary-fixed border border-tertiary">
                        <span className="material-symbols-outlined text-[14px]">health_and_safety</span>
                        {str('Welfare Emergency Grant', 'Obuyambi obw’amangu')}
                      </span>
                      <span className="text-xs text-text-muted">{str('Non-Repayable', 'Tebusasulwa')}</span>
                    </div>
                    <span className="text-xs text-text-muted flex items-center gap-1">
                      <span className="material-symbols-outlined text-[14px]">schedule</span>
                      {item.timeText}
                    </span>
                  </div>

                  <div className="p-4 space-y-3.5">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2.5">
                        <MemberAvatar name={item.memberName} photoUrl={photoFor(item)} sizeClass="w-11 h-11 text-sm" />
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-headline-sm text-primary">
                              {item.memberName}
                            </span>
                            <span className="text-xs bg-border-line text-text-muted font-bold px-1.5 py-0.5 rounded">
                              {str('No.', 'Na.')} {item.memberNo}
                            </span>
                          </div>
                          <div className="mt-1 text-xs text-text-muted flex items-center gap-1">
                            <span className="material-symbols-outlined text-[16px] text-red-600">
                              local_hospital
                            </span>
                            <span className="font-medium text-primary">{item.reason}</span>
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="text-xs text-text-muted block">{str('Initiator', 'Asabye')}</span>
                        <span className="text-xs font-semibold text-primary">{item.initiator}</span>
                      </div>
                    </div>

                    <div className="bg-surface p-3 rounded-lg border border-border-line flex items-center justify-between">
                      <span className="text-xs text-text-muted">{str('Approved Grant Sum', 'Obuyambi obukkiriziddwa')}</span>
                      <span className="font-mono text-currency-lg text-primary font-bold">
                        UGX {item.amount.toLocaleString('en-US')}
                      </span>
                    </div>

                    <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-2.5 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="material-symbols-outlined text-status-ok-tx text-[18px]">
                          account_balance_wallet
                        </span>
                        <div className="text-xs">
                          <span className="text-text-muted block">{str('Welfare Box Available', 'Ssente z’obuyambi eziriwo')}</span>
                          <span className="font-mono font-bold text-status-ok-tx">
                            UGX {(item.welfareAvailable ?? welfareFundBalance).toLocaleString('en-US')}
                          </span>
                        </div>
                      </div>
                      <span className="text-xs font-bold bg-status-ok-bg text-status-ok-tx px-2 py-0.5 rounded border border-emerald-300">
                         {welfareAvailabilityLabel(item)}
                      </span>
                    </div>

                    <KeyStepper firstBy={item.firstApprovedBy} language={language} />
                    <p className="text-[11px] text-text-muted bg-canvas-bg border border-border-line rounded-lg p-2">
                      {feeText(item.amount, (payoutFor(item) as 'MTN' | 'Airtel' | 'Cash') || 'Cash')}
                    </p>

                    <div className="flex items-center justify-between gap-2 bg-canvas-bg border border-border-line rounded-lg p-2.5">
                      <span className="text-[11px] font-bold text-primary uppercase">{str('Payout method', 'Engeri y’okusasula')}</span>
                      <div className="flex gap-1.5">
                        {(['Cash', 'MTN', 'Airtel'] as const).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setPayoutMethods((p) => ({ ...p, [item.id]: m }))}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border min-h-[36px] ${payoutFor(item) === m ? 'bg-primary text-white border-primary' : 'bg-white text-text-muted border-border-line'}`}
                          >
                            {payoutLabel(m)}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 pt-1">
                      <button
                        onClick={() => handleAction(item.id, 'reject', item.memberName)}
                        className="min-h-[56px] px-3 bg-status-bad-bg border-2 border-status-bad-tx text-status-bad-tx text-sm font-bold rounded-xl flex items-center justify-center gap-1.5 active:scale-95 transition-transform hover:bg-red-100"
                      >
                        <span className="material-symbols-outlined text-[18px]">close</span>
                        <span>{str('Reject', 'Gaana')}</span>
                      </button>
                      <button
                        onClick={() => handleAction(item.id, 'approve', item.memberName)}
                        className="min-h-[56px] px-3 bg-secondary hover:bg-primary-container text-white text-sm font-bold rounded-xl flex items-center justify-center gap-1.5 active:scale-95 transition-transform shadow-sm focus:ring-4 focus:ring-emerald-200"
                      >
                        <span className="material-symbols-outlined text-[18px]">key</span>
                        <span>{item.firstApprovedBy ? str('Key 2/2 — release', 'Ekisumuluzo 2/2 — fulumya') : str('Key 1/2', 'Ekisumuluzo 1/2')} ({payoutLabel(payoutFor(item))})</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            }

            if (item.type === 'savings_withdrawal') {
              return (
                <div
                  key={item.id}
                  className="bg-surface-card border border-border-line rounded-xl shadow-[0px_1px_3px_rgba(0,0,0,0.08)] overflow-hidden transition-all"
                >
                  <div className="bg-surface-container-low px-4 py-2.5 border-b border-border-line flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-surface-container-highest text-primary border border-border-strong">
                        <span className="material-symbols-outlined text-[14px]">savings</span>
                        {str('Savings Withdrawal', 'Okuggyayo ssente')} ({item.reqNumber})
                      </span>
                    </div>
                    <span className="text-xs text-text-muted flex items-center gap-1">
                      <span className="material-symbols-outlined text-[14px]">schedule</span>
                      {item.timeText}
                    </span>
                  </div>

                  <div className="p-4 space-y-3.5">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2.5">
                        <MemberAvatar name={item.memberName} photoUrl={photoFor(item)} sizeClass="w-11 h-11 text-sm" />
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-headline-sm text-primary">
                              {item.memberName}
                            </span>
                            <span className="text-xs bg-border-line text-text-muted font-bold px-1.5 py-0.5 rounded">
                              {str('No.', 'Na.')} {item.memberNo}
                            </span>
                          </div>
                          {item.phone && (
                            <div className="flex items-center gap-1.5 mt-1 text-xs text-text-muted">
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-red-100 text-red-900 font-bold border border-red-300 text-[11px]">
                                {item.provider} MoMo
                              </span>
                              <span className="font-mono text-on-surface">{item.phone}</span>
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="text-xs text-text-muted block">{str('Account Balance', 'Balansi ya akawunti')}</span>
                        <span className="font-mono text-xs font-bold text-primary">
                          UGX {(item.accountBalance ?? loanMember(item)?.sharesTotal ?? 0).toLocaleString('en-US')}
                        </span>
                      </div>
                    </div>

                    <div className="bg-surface p-3 rounded-lg border border-border-line flex items-center justify-between">
                      <span className="text-xs text-text-muted">{str('Requested Payout', 'Ssente ezisabiddwa')}</span>
                      <div className="text-right">
                        <span className="font-mono text-currency-lg text-primary font-bold">
                          UGX {item.amount.toLocaleString('en-US')}
                        </span>
                        <span className="text-xs text-text-muted block">
                          {str('Balance after withdrawal:', 'Balansi ng’amaze okuggyayo:')} UGX {Math.max(0, (item.accountBalance ?? loanMember(item)?.sharesTotal ?? 0) - item.amount).toLocaleString('en-US')}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 bg-canvas-bg border border-border-line rounded-lg p-2.5">
                      <span className="text-[11px] font-bold text-primary uppercase">{str('Payout method', 'Engeri y’okusasula')}</span>
                      <div className="flex gap-1.5">
                        {(['Airtel', 'MTN', 'Cash'] as const).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setPayoutMethods((p) => ({ ...p, [item.id]: m }))}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border min-h-[36px] ${payoutFor(item) === m ? 'bg-primary text-white border-primary' : 'bg-white text-text-muted border-border-line'}`}
                          >
                            {payoutLabel(m)}
                          </button>
                        ))}
                      </div>
                    </div>

                    <KeyStepper firstBy={item.firstApprovedBy} language={language} />

                    <div className="grid grid-cols-2 gap-2.5 pt-1">
                      <button
                        onClick={() => handleAction(item.id, 'reject', item.memberName)}
                        className="min-h-[56px] px-3 bg-status-bad-bg border-2 border-status-bad-tx text-status-bad-tx text-sm font-bold rounded-xl flex items-center justify-center gap-1.5 active:scale-95 transition-transform hover:bg-red-100"
                      >
                        <span className="material-symbols-outlined text-[18px]">close</span>
                        <span>{str('Reject', 'Gaana')}</span>
                      </button>
                      <button
                        onClick={() => handleAction(item.id, 'approve', item.memberName)}
                        className="min-h-[56px] px-3 bg-secondary hover:bg-primary-container text-white text-sm font-bold rounded-xl flex items-center justify-center gap-1.5 active:scale-95 transition-transform shadow-sm focus:ring-4 focus:ring-emerald-200"
                      >
                        <span className="material-symbols-outlined text-[18px]">key</span>
                        <span>{item.firstApprovedBy ? str('Key 2/2 — release', 'Ekisumuluzo 2/2 — fulumya') : str('Key 1/2', 'Ekisumuluzo 1/2')} ({payoutLabel(payoutFor(item))})</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            }

            return null;
          })
        )}
      </div>

      {/* DECIDED HISTORY — who approved/rejected, when, through which channel */}
      {(() => {
        const decided = approvals.filter((a) => a.status !== 'pending').slice(0, 10);
        if (decided.length === 0) return null;
        return (
          <section className="bg-surface-card border border-border-line rounded-xl p-4 space-y-2">
            <h3 className="text-xs font-bold text-primary uppercase tracking-wider">
              {str('Recently decided', 'Ebyakasalibwawo')} ({decided.length})
            </h3>
            {decided.map((d) => (
              <div key={d.id} className="flex items-center justify-between gap-2 p-2 bg-canvas-bg rounded-lg border border-border-line text-xs">
                <div className="min-w-0 flex items-center gap-2">
                  <MemberAvatar name={d.memberName} photoUrl={photoFor(d)} sizeClass="w-8 h-8 text-[11px]" />
                  <div className="min-w-0">
                    <span className="font-bold text-primary block truncate">
                      {d.memberName} <span className="font-mono text-text-muted">#{d.memberNo}</span>
                    </span>
                    <span className="text-[11px] text-text-muted block truncate">
                      {d.reqNumber} · {d.decidedBy ? str(`by ${d.decidedBy}`, `${d.decidedBy} y’asazeewo`) : str('by officer', 'omukungu y’asazeewo')}
                      {d.decidedAt ? ` · ${decisionDate(d.decidedAt)}` : ''}
                      {d.payoutMethod ? ` · ${str('via', 'mu')} ${payoutLabel(d.payoutMethod)}` : ''}
                      {d.status === 'rejected' && d.rejectReason ? ` · "${d.rejectReason}"` : ''}
                    </span>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <span className="font-mono font-bold text-primary block">UGX {d.amount.toLocaleString('en-US')}</span>
                     <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${d.status === 'approved' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}`}>
                       {d.status === 'approved' && d.payoutStatus === 'confirmed'
                         ? str('PAID', 'ZISASULIDDWA')
                         : d.status === 'approved'
                           ? str('APPROVED', 'KIKKIRIZIDDWA')
                           : d.status === 'rejected'
                             ? str('REJECTED', 'KIGAANIDDWA')
                             : str(d.status.toUpperCase(), d.status)}
                     </span>
                     {d.status === 'approved' && d.payoutStatus !== 'confirmed' && (
                       <button type="button" onClick={() => confirmPayout(d)} className="mt-1 min-h-[36px] px-2 rounded-lg bg-primary text-white text-[10px] font-bold">{str('Confirm payout', 'Kakasa okusasula')}</button>
                     )}
                </div>
              </div>
            ))}
          </section>
        );
      })()}

      {/* PERSISTENT RECONCILIATION SUMMARY BOTTOM DOCK */}
      <div className="p-3 bg-white border border-border-line rounded-lg text-center shadow-sm">
        <p className="text-xs text-text-muted flex items-center justify-center gap-1.5">
          <span className="material-symbols-outlined text-[16px] text-primary">
            sync_saved_locally
          </span>
          {str('Approvals are saved on this phone, even offline.', 'Okukkiriza kuterekebwa ku ssimu eno, ne bwe wataba mutimbagano.')}
        </p>
      </div>

      {keyTarget && (
        <ApprovalsKeyModal
          isOpen={!!keyTarget}
           keyLabel={keyTarget.firstApprovedBy ? str('Key 2/2 — approve payout', 'Ekisumuluzo 2/2 — kkiriza okusasula') : str('Key 1/2', 'Ekisumuluzo 1/2')}
          memberLine={`${keyTarget.memberName} (#${keyTarget.memberNo})`}
          amountText={`UGX ${keyTarget.amount.toLocaleString('en-US')}`}
          officers={officers}
          excludeName={keyTarget.firstApprovedBy}
          onCancel={() => setKeyTargetId(null)}
          onConfirm={handleKeyConfirm}
        />
      )}
      <PromptDialog
        isOpen={!!rejectTarget}
        title={rejectTarget
          ? str(`Why is ${rejectTarget.name}'s request being rejected?`, `Lwaki okusaba kwa ${rejectTarget.name} kugaaniddwa?`)
          : str('Reject request', 'Gaana okusaba')}
        placeholder={str('Reason (optional — shown in history)', 'Ensonga (si ya buwaze — erabikira mu byafaayo)')}
        confirmLabel={str('Reject request', 'Gaana okusaba')}
        language={language}
        onSubmit={(reason) => {
          if (reason !== null && rejectTarget) {
            onReject(rejectTarget.id, reason.trim() || undefined);
            showToast(str(`Request for ${rejectTarget.name} rejected.`, `Okusaba kwa ${rejectTarget.name} kugaaniddwa.`));
          }
          setRejectTarget(null);
        }}
      />
    </main>
  );
};
