import React from 'react';
import { ApprovalItem, Language, Member, ScreenId, ShopProduct } from '../types';
import { MemberAvatar } from '../components/MemberAvatar';
import { KeyStepper } from '../components/KeyStepper';
import { buildBalanceSnapshot, smsHref, waHref } from '../utils/smsReminders';
import { SpeakButton } from '../components/SpeakButton';
import { speakableAmount } from '../utils/speech';

interface MemberHomeViewProps {
  member: Member;
  requests: ApprovalItem[];
  memberBusinesses: ShopProduct[];
  groupName?: string;
  language?: Language;
  onNavigate: (screen: ScreenId) => void;
  /** Officers' group home — members see this only via a quiet link. */
  onOpenGroupHome?: () => void;
}

/**
 * Member-first home: my savings, my loan position, my requests with
 * approval status, and my neighbours' businesses to buy from.
 * This is the screen a member sees on their OWN phone.
 */
export const MemberHomeView: React.FC<MemberHomeViewProps> = ({
  member,
  requests,
  memberBusinesses,
  groupName = 'Savings Group',
  language = 'EN',
  onNavigate,
  onOpenGroupHome,
}) => {
  const str = (en: string, lu: string) => (language === 'LU' ? lu : en);
  const latest = requests.find((r) => r.type === 'vsla_loan');
  const mine = memberBusinesses.filter((p) => p.sellerName === member.name);
  const others = memberBusinesses.filter((p) => p.sellerName !== member.name);

  const buyText = (p: ShopProduct) =>
    language === 'LU'
      ? `Wasuze otya ${p.sellerName || 'there'}, nze ${member.name} ow’omu ${groupName}. Njagala kugula ${p.name} ku UGX ${p.salePrice.toLocaleString()}. Kikyaliwo?`
      : `Hi ${p.sellerName || 'there'}, I'm ${member.name} from ${groupName}. I'd like to buy ${p.name} at UGX ${p.salePrice.toLocaleString()}. Still available?`;

  // The member's own record, in a message they can forward to anyone.
  const myRecord = buildBalanceSnapshot(
    {
      id: member.id,
      no: member.no,
      name: member.name,
      phone: member.phone,
      loanBalance: member.loanBalance,
      sharesTotal: member.sharesTotal,
      welfareBalance: member.welfareBalance,
    },
    { groupName, lang: language }
  );

  const businessCard = (p: ShopProduct) => (
    <div key={p.id} className="p-3 bg-canvas-bg rounded-lg border border-border-line space-y-1.5">
      <div className="flex items-start gap-3">
        {p.imageUrl ? (
          <img src={p.imageUrl} alt={p.name} className="w-12 h-12 rounded-lg object-cover shrink-0" />
        ) : (
          <div className="w-12 h-12 rounded-lg bg-[#E8F5EE] text-secondary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined">storefront</span>
          </div>
        )}
        <div className="flex items-center justify-between gap-2 flex-1 min-w-0">
        <p className="text-xs font-bold text-primary truncate">
          {p.name}
          {p.kind === 'service' && (
            <span className="ml-1.5 px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 text-[10px] font-bold">SERVICE</span>
          )}
        </p>
        <p className="font-mono text-xs font-bold shrink-0">UGX {p.salePrice.toLocaleString()}/{p.unit}</p>
       </div>
       </div>
       <p className="text-xs text-text-muted">
        {p.sellerName || str('A fellow member', 'Mmemba munno')} · {str('Stock:', 'Ebisigaddewo:')} {p.stockQty}
        {p.sellerName === member.name && <span className="ml-1.5 font-bold text-secondary">· {str('Yours', 'Kyo')}</span>}
      </p>
      {p.sellerName !== member.name && !!p.sellerPhone && p.stockQty > 0 && (
        <div className="grid grid-cols-2 gap-1.5">
          <a
            href={smsHref(p.sellerPhone || '', buyText(p))}
            className="py-2 bg-primary-container text-white rounded-lg font-bold text-xs flex items-center justify-center gap-1 active:scale-95"
          >
            <span className="material-symbols-outlined text-[16px]">sms</span> {str('Ask to buy', 'Saba okugula')}
          </a>
          <a
            href={waHref(p.sellerPhone || '', buyText(p))}
            target="_blank"
            rel="noreferrer"
            className="py-2 bg-secondary text-white rounded-lg font-bold text-xs flex items-center justify-center gap-1 active:scale-95"
          >
            <span className="material-symbols-outlined text-[16px]">chat</span> WhatsApp
          </a>
        </div>
      )}
    </div>
  );

  return (
    <main className="w-full max-w-lg mx-auto px-4 pt-4 pb-14 flex-1 space-y-4">
      <div className="flex items-center gap-3">
        <MemberAvatar name={member.name} initials={member.initials} photoUrl={member.photoUrl} sizeClass="w-12 h-12 text-sm" />
        <div className="min-w-0 flex-1">
          <h1 className="font-bold text-primary truncate">
            {str('Hi', 'Wasuze otya')} {member.name.split(' ')[0]}!
          </h1>
          <p className="text-xs text-text-muted truncate">
            {groupName} · #{member.no}
          </p>
        </div>
        {onOpenGroupHome && (
          <button
            type="button"
            onClick={onOpenGroupHome}
            className="text-xs font-bold text-text-muted underline shrink-0"
          >
            {str('Group home →', 'Ekibiina →')}
          </button>
        )}
      </div>

      {/* One picture, one number, one button. Everything else is under More. */}
      <section className="bg-primary-container text-white rounded-2xl p-5 text-center shadow-sm">
        <span className="material-symbols-outlined text-lime" style={{ fontSize: 56 }} aria-hidden="true">savings</span>
        <p className="text-lg font-bold">{str('My savings', 'Eby’okutereka byange')}</p>
        <p className="font-mono text-4xl font-bold mt-1">{member.sharesTotal.toLocaleString()}</p>
        <p className="text-sm font-bold text-primary-fixed">UGX</p>
      </section>

      <section className="bg-surface-card border-2 border-border-strong rounded-2xl p-5 text-center">
        <span className="material-symbols-outlined text-primary" style={{ fontSize: 56 }} aria-hidden="true">payments</span>
        <p className="text-lg font-bold text-primary">
          {member.loanBalance > 0 ? str('I owe', 'Ebbanja lyange') : str('No loan', 'Tolina bbanja')}
        </p>
        {member.loanBalance > 0 && (
          <p className="font-mono text-4xl font-bold text-primary mt-1">{member.loanBalance.toLocaleString()}</p>
        )}
        {latest && (
          <p className="text-base font-bold text-text-muted mt-2">
            {latest.status === 'pending'
              ? str('Loan request: waiting', 'Okusaba ebbanja: kulindirira')
              : latest.status === 'approved'
                ? str('Loan request: yes', 'Okusaba ebbanja: kukkiriziddwa')
                : str('Loan request: no', 'Okusaba ebbanja: kugaaniddwa')}
          </p>
        )}
      </section>

      <button
        type="button"
        onClick={() => onNavigate(member.loanBalance > 0 ? 'member_passbook' : 'new_loan')}
        className="w-full min-h-[72px] rounded-2xl bg-lime text-forest text-xl font-bold flex items-center justify-center gap-3 active:scale-[0.99]"
      >
        <span className="material-symbols-outlined" style={{ fontSize: 32 }} aria-hidden="true">
          {member.loanBalance > 0 ? 'menu_book' : 'add_card'}
        </span>
        {member.loanBalance > 0 ? str('See my payments', 'Laba bye nsasudde') : str('Ask for a loan', 'Saba ebbanja')}
      </button>

      <SpeakButton
        className="w-full justify-center min-h-[64px] !text-lg"
        label={str('Listen', 'Wuliriza')}
        text={`My savings: ${speakableAmount(member.sharesTotal)} shillings. ${member.loanBalance > 0 ? `I owe ${speakableAmount(member.loanBalance)} shillings.` : 'I have no loan.'}`}
      />

      <details className="group">
        <summary className="list-none cursor-pointer min-h-[56px] rounded-2xl border-2 border-border-line text-lg font-bold text-primary flex items-center justify-center gap-2">
          <span className="material-symbols-outlined" aria-hidden="true">menu</span>
          {str('More', 'Ebirala')}
        </summary>
        <div className="space-y-4 pt-4">
          <button
            type="button"
            onClick={() => onNavigate('member_passbook')}
            className="w-full min-h-[56px] rounded-xl bg-primary text-white font-bold"
          >
            {str('My passbook', 'Akatabo kange')}
          </button>
      {/* Proof, not promises: the member can send their own record to whoever
          needs to see it. This is the whole point of a savings group. */}
      <section className="bg-surface-card border border-border-strong rounded-xl p-3.5 space-y-2">
        <h3 className="text-xs font-bold text-primary flex items-center gap-1.5">
          <span className="material-symbols-outlined text-[18px]">verified_user</span>
          {str('Show my record to anyone', 'Laga akatabo kange')}
        </h3>
        <p className="text-[11px] text-text-muted">
          {str(
            'Sends your savings, loan and welfare in one message. Use it when someone asks how much you have saved.',
            'Kiweereza eby’okutereka, ebbanja n’obuyambi bwo mu bubaka bumu. Kikozese nga waliwo akubuuzizza by’oterese.'
          )}
        </p>
        <div className="flex gap-2">
          <a
            href={smsHref(member.phone, myRecord)}
            className="flex-1 min-h-[48px] rounded-xl bg-primary text-white font-bold text-xs flex items-center justify-center gap-1.5 active:scale-[0.99]"
          >
            <span className="material-symbols-outlined text-[18px]">sms</span>
            SMS
          </a>
          <a
            href={waHref(member.phone, myRecord)}
            className="flex-1 min-h-[48px] rounded-xl bg-[#DCFCE7] text-[#166534] border border-[#86efac] font-bold text-xs flex items-center justify-center gap-1.5 active:scale-[0.99]"
          >
            <span className="material-symbols-outlined text-[18px]">chat</span>
            WhatsApp
          </a>
        </div>
      </section>

      {/* My requests + approval tracking */}
      <section className="bg-surface-card border border-border-line rounded-xl p-4 space-y-2">
        <h3 className="text-xs font-bold text-primary uppercase tracking-wider">
           {str('My requests', 'Bye nsabye')} ({requests.length})
        </h3>
        {requests.length === 0 ? (
          <p className="text-xs text-text-muted">{str('No requests yet. Tap “Request a loan” above.', 'Tonnasaba kintu. Nyiga “Saba ebbanja” waggulu.')}</p>
        ) : (
          requests.slice(0, 5).map((r) => (
            <div key={r.id} className="p-2.5 bg-canvas-bg rounded-lg border border-border-line space-y-1.5">
               <p className="text-xs font-bold font-mono">UGX {r.amount.toLocaleString()} · {r.reqNumber}</p>
               <p className="text-[10px] text-text-muted">{r.type === 'vsla_loan' ? str('Loan', 'Ebbanja') : r.type === 'welfare_grant' ? str('Welfare', 'Obuyambi') : str('Savings withdrawal', 'Okuggyayo eby’okutereka')}</p>
              <KeyStepper
                firstBy={r.firstApprovedBy}
                decided={r.status === 'approved'}
                language={language}
                compact
              />
              {r.status !== 'pending' && (
                <p className="text-xs text-text-muted truncate">
                   {r.status === 'approved'
                     ? r.payoutStatus === 'confirmed'
                       ? `${str('Paid', 'Zisasuliddwa')}${r.decidedBy ? ` · ${r.decidedBy}` : ''}`
                       : `${str('Approved — waiting for payment confirmation', 'Kikkiriziddwa — tulinze okukakasa nti osasuliddwa')}`
                     : `${str('Rejected', 'Kigaaniddwa')}${r.rejectReason ? ` — ${r.rejectReason}` : ''}`}
                </p>
              )}
            </div>
          ))
        )}
      </section>

      {/* Neighbours' ventures — the gold */}
      <section className="bg-surface-card border border-border-line rounded-xl p-4 space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-primary uppercase tracking-wider">
            {str('Buy from each other', 'Mugulagane mwekka')} ({memberBusinesses.length})
          </h3>
          <button type="button" onClick={() => onNavigate('shop')} className="text-xs font-bold text-secondary underline">
            {str('Open shop →', 'Ggulawo edduuka →')}
          </button>
        </div>
        {memberBusinesses.length === 0 ? (
          <p className="text-xs text-text-muted">
            {str('No businesses listed yet. List yours in the shop so neighbours can buy from you.', 'Tewannabaawo bizinensi. Teeka eyiyo mu dduuka, baliraanwa bakuguleko.')}
          </p>
        ) : (
          <>
            {mine.map(businessCard)}
            {others.map(businessCard)}
          </>
        )}
      </section>
        </div>
      </details>
    </main>
  );
};
