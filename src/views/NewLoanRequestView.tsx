import React, { useState } from 'react';
import { Language, Member, ScreenId } from '../types';
import { DEFAULT_BORROW_MULTIPLIER, DEFAULT_LOAN_MINIMUM, DEFAULT_LOAN_RATES, DEFAULT_REQUIRED_GUARANTORS, loanRateForTerm } from '../utils/policy';
import { MemberAvatar } from '../components/MemberAvatar';
import { smsHref, waHref } from '../utils/smsReminders';

interface NewLoanRequestViewProps {
  members?: Member[];
  onNavigate: (screen: ScreenId) => void;
  requestAsMemberNo?: string;
  language?: Language;
  requiredGuarantors?: number;
  borrowMultiplier?: number;
  loanMinimum?: number;
  loanRates?: typeof DEFAULT_LOAN_RATES;
  secretaryName?: string;
  secretaryPhone?: string;
  onSubmitLoan: (loan: {
    memberName: string;
    memberNo: string;
    amount: number;
    term: string;
    serviceFee: number;
    purpose: string;
    guarantorNos: string[];
    phone: string;
    provider: 'MTN' | 'Airtel';
  }) => void;
}

export const NewLoanRequestView: React.FC<NewLoanRequestViewProps> = ({
  members = [],
  onNavigate,
  requestAsMemberNo,
  language = 'EN',
  requiredGuarantors = DEFAULT_REQUIRED_GUARANTORS,
  borrowMultiplier = DEFAULT_BORROW_MULTIPLIER,
  loanMinimum = DEFAULT_LOAN_MINIMUM,
  loanRates = DEFAULT_LOAN_RATES,
  secretaryName = 'Group secretary',
  secretaryPhone = '',
  onSubmitLoan,
}) => {
  const roster = members;
  const lockedNo = requestAsMemberNo && roster.some((m) => m.no === requestAsMemberNo) ? requestAsMemberNo : undefined;
  const initialNo = lockedNo || roster[0]?.no || '';
  const [selectedNo, setSelectedNo] = useState(initialNo);
  const [guarantorNos, setGuarantorNos] = useState<string[]>([]);
  const fullMember = (roster.find((m) => m.no === selectedNo) || roster[0]) as Member;
  const str = (en: string, lu: string) => (language === 'LU' ? lu : en);

  const shares = fullMember?.sharesTotal || 0;
  const maxLimit = fullMember?.maxBorrowLimit || shares * borrowMultiplier;
  const loanBalance = fullMember?.loanBalance || 0;
  const activeLoanBalance =
    fullMember?.activeLoan && typeof fullMember.activeLoan.balance === 'number'
      ? fullMember.activeLoan.balance
      : loanBalance;
  const hasActiveLoan = activeLoanBalance > 0 || loanBalance > 0;

  const STEP = 50_000;
  const [requestedAmount, setRequestedAmount] = useState(0);
  const [term, setTerm] = useState('3 months');
  const [choice, setChoice] = useState('');
  const [otherPurpose, setOtherPurpose] = useState('');
  // Nothing is called wrong until the person has tried to send.
  const [tried, setTried] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const selectMember = (no: string) => {
    setSelectedNo(no);
    setGuarantorNos([]);
    setRequestedAmount(0);
    setTried(false);
    setIsSubmitted(false);
  };

  const reasons = [
    { id: 'school', icon: 'menu_book', label: str('School fees', 'Essomero') },
    { id: 'farm', icon: 'grass', label: str('Farming', 'Bulimi') },
    { id: 'business', icon: 'storefront', label: str('Business', 'Bizinensi') },
    { id: 'health', icon: 'local_hospital', label: str('Sickness', 'Bulwadde') },
    { id: 'other', icon: 'edit_note', label: str('Other', 'Ekirala') },
  ];
  const purpose = choice === 'other' ? otherPurpose.trim() : reasons.find((r) => r.id === choice)?.label || '';

  const interestFee = requestedAmount * (loanRateForTerm(term, loanRates) / 100);
  const totalRepayable = requestedAmount + interestFee;
  const overLimit = requestedAmount > maxLimit;
  const underMin = requestedAmount < loanMinimum;
  const guarantorsReady = guarantorNos.length >= requiredGuarantors;
  const purposeReady = purpose.length > 0;
  const eligible = !!fullMember && !hasActiveLoan && !overLimit && !underMin && guarantorsReady && purposeReady;
  const cannotBorrow = hasActiveLoan || maxLimit < loanMinimum;

  const money = (n: number) => `UGX ${n.toLocaleString('en-US')}`;
  const missing = overLimit
    ? str(`Too much. The most is ${money(maxLimit)}.`, `Zisusse. Ezisinga obungi ze ${money(maxLimit)}.`)
    : underMin
      ? str(`Choose how much. The least is ${money(loanMinimum)}.`, `Londa omuwendo. Ogusinga obutono gwa ${money(loanMinimum)}.`)
      : !purposeReady
        ? str('Choose what the loan is for.', 'Londa ky’oyagalira ebbanja.')
        : !guarantorsReady
          ? str(`Choose ${requiredGuarantors} member${requiredGuarantors === 1 ? '' : 's'} to confirm.`, `Londa bammemba ${requiredGuarantors} abakakasa.`)
          : null;

  const more = () => setRequestedAmount((n) => Math.min(maxLimit, n < loanMinimum ? loanMinimum : n + STEP));
  const less = () => setRequestedAmount((n) => (n - STEP < loanMinimum ? 0 : n - STEP));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!eligible || !fullMember) return;
    onSubmitLoan({
      memberName: fullMember.name,
      memberNo: fullMember.no,
      amount: requestedAmount,
      term,
      serviceFee: interestFee,
      purpose,
      guarantorNos,
      phone: fullMember.phone,
      provider: (fullMember.provider === 'Airtel' ? 'Airtel' : 'MTN') as 'MTN' | 'Airtel',
    });
    setIsSubmitted(true);
  };

  const phoneRequestText = fullMember
    ? str(`Loan request from ${fullMember.name}: ${money(requestedAmount)} for ${purpose || 'a group-approved purpose'}. Please review it in the VSLA app.`, `Okusaba ebbanja okuva eri ${fullMember.name}: ${money(requestedAmount)} ku ${purpose || 'a group-approved purpose'}. Kkebere mu App ya VSLA.`)
    : '';

  if (roster.length === 0) {
    return (
      <main className="w-full max-w-lg mx-auto px-4 pt-4 pb-12 flex-1 space-y-4">
        <button onClick={() => onNavigate('home')} className="w-9 h-9 rounded-lg bg-surface-card border border-border-strong flex items-center justify-center text-primary" type="button">
          <span className="material-symbols-outlined text-lg">arrow_back</span>
        </button>
        <section className="bg-surface-card border border-border-line rounded-xl p-5 text-center space-y-3">
          <span className="material-symbols-outlined text-4xl text-secondary">group_add</span>
           <h1 className="text-headline-md font-bold text-primary">{str('No members yet', 'Tewannabaawo bammemba')}</h1>
           <p className="text-sm text-text-muted">{str('Add the first real member before requesting a loan.', 'Sooka oyongereko mmemba nga tonnasaba bbanja.')}</p>
           <button onClick={() => onNavigate('member_passbook')} className="min-h-[48px] px-5 bg-primary text-white rounded-lg font-bold" type="button">{str('Add a member', 'Yongerako bammemba')}</button>
        </section>
      </main>
    );
  }

  const card = 'bg-surface-card border border-border-line rounded-2xl p-4 space-y-3';
  const question = 'text-lg font-bold text-primary';

  return (
    <main className="w-full max-w-lg mx-auto px-4 pt-4 pb-12 flex-1 space-y-4">
      <div className="flex items-center gap-3">
        <button
          onClick={() => onNavigate(requestAsMemberNo ? 'member_home' : 'home')}
          aria-label={str('Back', 'Ddayo')}
          className="w-12 h-12 rounded-xl bg-surface-card border border-border-strong flex items-center justify-center text-primary shrink-0"
          type="button"
        >
          <span className="material-symbols-outlined">arrow_back</span>
        </button>
        <h1 className="text-headline-md font-bold text-primary">{str('Ask for a loan', 'Saba ebbanja')}</h1>
      </div>

      {isSubmitted ? (
        <section className="bg-status-ok-bg border-2 border-secondary rounded-2xl p-6 text-center space-y-3">
          <span className="material-symbols-outlined text-secondary" style={{ fontSize: 56 }}>check_circle</span>
          <h2 className="text-headline-md font-bold text-status-ok-tx">{str('Sent!', 'Kiweerezeddwa!')}</h2>
          <p className="text-sm text-status-ok-tx">
            {str(`${money(requestedAmount)}. Two officers must now say yes.`, `${money(requestedAmount)}. Kati abakungu babiri balina okukkiriza.`)}
          </p>
          <button
            type="button"
            onClick={() => onNavigate(requestAsMemberNo ? 'member_home' : 'approvals')}
            className="w-full min-h-[56px] bg-secondary text-white text-base font-bold rounded-xl"
          >
            {requestAsMemberNo ? str('OK', 'Kale') : str('Open Approvals', 'Ggulawo ebirindirira')}
          </button>
        </section>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {!lockedNo && (
            <section className={card}>
              <h2 className={question}>{str('Who?', 'Ani?')}</h2>
              <div className="grid grid-cols-3 gap-2">
                {roster.map((m) => (
                  <button
                    key={m.no}
                    type="button"
                    aria-pressed={selectedNo === m.no}
                    onClick={() => selectMember(m.no)}
                    className={`min-h-[76px] rounded-xl border-2 p-1.5 flex flex-col items-center justify-center gap-1 ${selectedNo === m.no ? 'border-secondary bg-status-ok-bg' : 'border-border-line bg-canvas-bg'}`}
                  >
                    <MemberAvatar name={m.name} initials={m.initials} photoUrl={m.photoUrl} sizeClass="w-9 h-9 text-xs" />
                    <span className="text-xs font-bold text-primary leading-tight text-center line-clamp-2">{m.name}</span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {cannotBorrow ? (
            <section className="bg-status-warn-bg rounded-2xl p-5 text-center space-y-2">
              <span className="material-symbols-outlined text-status-warn-tx" style={{ fontSize: 48 }}>info</span>
              <p className="text-base font-bold text-status-warn-tx">
                {hasActiveLoan
                  ? str(`Pay your loan first: ${money(activeLoanBalance)}.`, `Sooka osasule ebbanja lyo: ${money(activeLoanBalance)}.`)
                  : str('Save more first, then you can borrow.', 'Sooka oterekeko, olyoke weewole.')}
              </p>
            </section>
          ) : (
            <>
              <section className={card}>
                <h2 className={question}>{str('How much?', 'Ssente mmeka?')}</h2>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={less} aria-label={str('Less', 'Kendeeza')} className="w-14 h-14 shrink-0 rounded-full bg-surface-container text-primary text-3xl font-bold">−</button>
                  <input
                    inputMode="numeric"
                    aria-label={str('Amount in shillings', 'Omuwendo mu ssiringi')}
                    value={requestedAmount ? requestedAmount.toLocaleString('en-US') : ''}
                    placeholder="0"
                    onChange={(e) => setRequestedAmount(Number(e.target.value.replace(/\D/g, '').slice(0, 9)))}
                    className="flex-1 min-w-0 min-h-[64px] rounded-xl border-2 border-primary bg-surface-card text-center font-mono text-2xl font-bold text-primary"
                  />
                  <button type="button" onClick={more} aria-label={str('More', 'Ebirala')} className="w-14 h-14 shrink-0 rounded-full bg-primary text-white text-3xl font-bold">+</button>
                </div>
                <p className={`text-sm font-bold text-center ${overLimit ? 'text-red-800' : 'text-text-muted'}`}>
                  {overLimit
                    ? missing
                    : str(`You can ask up to ${money(maxLimit)}`, `Osobola okusaba okutuuka ku ${money(maxLimit)}`)}
                </p>
              </section>

              <section className={card}>
                <h2 className={question}>{str('What for?', 'Za kukola ki?')}</h2>
                <div className="grid grid-cols-3 gap-2">
                  {reasons.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      aria-pressed={choice === r.id}
                      onClick={() => setChoice(r.id)}
                      className={`min-h-[76px] rounded-xl border-2 flex flex-col items-center justify-center gap-1 ${choice === r.id ? 'border-secondary bg-status-ok-bg' : 'border-border-line bg-canvas-bg'}`}
                    >
                      <span className="material-symbols-outlined text-primary" style={{ fontSize: 28 }}>{r.icon}</span>
                      <span className="text-xs font-bold text-primary">{r.label}</span>
                    </button>
                  ))}
                </div>
                {choice === 'other' && (
                  <input
                    type="text"
                    value={otherPurpose}
                    onChange={(e) => setOtherPurpose(e.target.value)}
                    placeholder={str('Write it here', 'Wandiika wano')}
                    className="w-full min-h-[52px] px-3 rounded-xl border border-border-strong bg-canvas-bg text-base text-primary"
                  />
                )}
              </section>

              <section className={card}>
                <h2 className={question}>{str('Pay back in', 'Onoosasulira mu')}</h2>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: '1 month', label: str('1 month', 'Mwezi 1') },
                    { id: '2 months', label: str('2 months', 'Myezi 2') },
                    { id: '3 months', label: str('3 months', 'Myezi 3') },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      aria-pressed={term === t.id}
                      onClick={() => setTerm(t.id)}
                      className={`min-h-[56px] rounded-xl border-2 text-sm font-bold text-primary ${term === t.id ? 'border-secondary bg-status-ok-bg' : 'border-border-line bg-canvas-bg'}`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
                {requestedAmount > 0 && (
                  <div className="bg-canvas-bg rounded-xl p-3 text-center">
                    <p className="text-sm text-text-muted">{str('You will pay back', 'Ojja kusasula')}</p>
                    <p className="font-mono text-2xl font-bold text-primary">{money(totalRepayable)}</p>
                    <p className="text-xs text-text-muted">{str(`${money(interestFee)} is the charge`, `${money(interestFee)} z’ekisale`)}</p>
                  </div>
                )}
              </section>

              {requiredGuarantors > 0 && (
                <section className={card}>
                  <h2 className={question}>
                    {str('Who confirms?', 'Ani akakasa?')} <span className="font-mono text-sm text-text-muted">{guarantorNos.length}/{requiredGuarantors}</span>
                  </h2>
                  <div className="grid grid-cols-3 gap-2">
                    {roster.filter((m) => m.no !== fullMember.no).map((m) => {
                      const selected = guarantorNos.includes(m.no);
                      return (
                        <button
                          key={m.no}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => setGuarantorNos((current) => selected ? current.filter((no) => no !== m.no) : [...current, m.no])}
                          className={`min-h-[76px] rounded-xl border-2 p-1.5 flex flex-col items-center justify-center gap-1 ${selected ? 'border-secondary bg-status-ok-bg' : 'border-border-line bg-canvas-bg'}`}
                        >
                          <MemberAvatar name={m.name} initials={m.initials} photoUrl={m.photoUrl} sizeClass="w-9 h-9 text-xs" />
                          <span className="text-xs font-bold text-primary leading-tight text-center line-clamp-2">{m.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {tried && missing && (
                <p role="alert" className="text-sm font-bold text-red-800 bg-red-50 border border-red-200 rounded-xl p-3 text-center">{missing}</p>
              )}

              <button type="submit" className="w-full min-h-[64px] rounded-2xl bg-secondary text-white text-lg font-bold flex items-center justify-center gap-2 active:scale-[0.99]">
                <span className="material-symbols-outlined">send</span>
                {str('Send', 'Weereza')}
              </button>

              {secretaryPhone && !underMin && !overLimit && purposeReady && (
                <details className={card}>
                  <summary className="text-sm font-bold text-primary cursor-pointer">{str('Ask by phone instead', 'Saba ng’okozesa essimu')}</summary>
                  <div className="grid grid-cols-2 gap-2">
                    <a href={smsHref(secretaryPhone, phoneRequestText)} className="min-h-[48px] rounded-xl bg-primary-container text-white text-sm font-bold flex items-center justify-center">SMS</a>
                    <a href={waHref(secretaryPhone, phoneRequestText)} target="_blank" rel="noreferrer" className="min-h-[48px] rounded-xl bg-secondary text-white text-sm font-bold flex items-center justify-center">WhatsApp</a>
                  </div>
                  <p className="text-xs text-text-muted">{str(`Goes to ${secretaryName}.`, `Kigenda eri ${secretaryName}.`)}</p>
                </details>
              )}
            </>
          )}
        </form>
      )}
    </main>
  );
};
