import React, { useState } from 'react';
import { FraudCategory, FRAUD_CATEGORIES, buildFraudReportMessage, waHref } from '../utils/smsReminders';
import { SpeakButton } from '../components/SpeakButton';
import { Language, ScreenId } from '../types';

interface HelpViewProps {
  onNavigate: (screen: ScreenId) => void;
  language?: Language;
  isPractice?: boolean;
  onEnterPractice?: () => void;
  onExitPractice?: () => void;
  groupName?: string;
  boxIdentifier?: string;
  reporterName?: string;
}

const SUPPORT_WHATSAPP = '256727790003';

/**
 * Upgrade #18 — in-app Help & Support center.
 */
export const HelpView: React.FC<HelpViewProps> = ({
  onNavigate,
  language = 'EN',
  isPractice = false,
  onEnterPractice,
  onExitPractice,
  groupName = 'Savings Group',
  boxIdentifier = '',
  reporterName = '',
}) => {
  const [open, setOpen] = useState<number | null>(0);
  const [fraudCat, setFraudCat] = useState<FraudCategory>('missing');
  const [fraudDetails, setFraudDetails] = useState('');
  const [fraudNamed, setFraudNamed] = useState(false);
  const [fraudSent, setFraudSent] = useState(false);
  const str = (en: string, lu: string) => language === 'LU' ? lu : en;
  const displayGroupName = !groupName || groupName === 'Savings Group' ? str('Savings Group', 'Ekibiina eky’okutereka') : groupName;
  const lang = language === 'LU' ? 'LU' : 'EN';

  const fraudCategoryLabels: Record<FraudCategory, string> = {
    missing: str('Missing money', 'Ssente ezibula'),
    balance: str('Wrong balance', 'Balansi enkyamu'),
    leader: str('Leader problem', 'Ekizibu ku mukungu'),
    app: str('App not working', 'App tekola'),
    other: str('Something else', 'Ekirala'),
  };
  const supportMessage = str(
    'Hello VSLA UG support, I need help with my savings group.',
    'Wasuze otya VSLA UG, nneetaaga obuyambi ku kibiina kyange eky’okutereka.'
  );
  const fraudMessage = language === 'LU'
    ? `VSLA UG — OKULOOPA (kya kyama)\nEkibiina: ${displayGroupName} (${boxIdentifier})\nEnsonga: ${fraudCategoryLabels[fraudCat]}\nAloopa: ${fraudNamed && reporterName ? reporterName : 'Mmemba (erinnya likwekeddwa)'}\nEbisingawo: ${fraudDetails.trim().slice(0, 500) || '—'}`
    : buildFraudReportMessage({
        groupName,
        boxIdentifier,
        category: fraudCat,
        details: fraudDetails,
        reporterName: fraudNamed ? reporterName : '',
        lang,
      });
  const fraudLink = waHref(SUPPORT_WHATSAPP, fraudMessage);

  const faqs = [
    {
      q: str('The screen went white / the app froze. What do I do?', 'Essimu efuuse njeru / App eyimiridde. Nkole ntya?'),
      a: str('Close the app and reopen it. If it repeats, download the emergency backup first, then use Backup & Audit → Restore. Never reset real group data.', 'Ggalawo App ogiggulewo buto. Bwe kiddamu, sooka owanule backup ey’amangu, olyoke okozese Backup → Zzaawo. Tosangula biwandiiko bya kibiina ebituufu.'),
    },
    {
      q: str('How do I add a new member?', 'Nyongera ntya mmemba omupya?'),
      a: str('Share your group invite code (Home → Invite). The member opens the app, taps the group menu → Join with Invite Code, and enters their name and phone.', 'Weereza koodi y’ekibiina (Awaka → Yita). Mmemba aggulawo App, anyiga ku menu y’ekibiina → Weegatte ne koodi, n’awandiika erinnya lye n’essimu.'),
    },
    {
      q: str('Cash counted does not match the expected total?', 'Ssente ezibaliddwa tezikwatagana n’ezisuubirwa?'),
      a: str('Recount with two keyholders watching. If a gap remains, record the reason in Meeting Close and recount before sealing. The box stays locked until the count matches.', 'Muddemu mubale ng’abakwasi b’ebisumuluzo babiri balaba. Enjawulo bw’esigalawo, wandiika ensonga mu Ggalawo olukiiko, muddemu mubale nga temunnasiba. Ebokisi esigala nsibe okutuusa ng’omuwendo gukwatagana.'),
    },
    {
      q: str('How do I print a receipt or report?', 'Nkuba ntya lisiiti oba lipoota ku lupapula?'),
      a: str('Every repayment and share purchase shows a receipt with a Print button. Reports → Print Report prints the full group report. Any phone with a Bluetooth printer works.', 'Buli kusasula na kugula migabo kulaga lisiiti eriko bbaatuni ya Kuba. Lipoota → Kuba lipoota ekuba lipoota y’ekibiina yonna. Essimu yonna erina printer ya Bluetooth esobola.'),
    },
    {
      q: str('Is my data safe without internet?', 'Ebiwandiiko byange tebirina mutawaana ne bwe wataba yintaneeti?'),
      a: str('Yes — the app is offline-first. Records live on the phone and sync when you are back online. Download a backup (JSON) after every meeting.', 'Yee — App ekola awatali yintaneeti. Ebiwandiiko bibeera ku ssimu ne biweerezebwa nga yintaneeti ekomyewo. Wanula backup (JSON) buli lukiiko.'),
    },
  ];

  return (
    <main className="w-full max-w-lg mx-auto px-4 pt-4 pb-14 flex-1 space-y-4">
      <div className="flex items-center gap-2">
         <button
           onClick={() => onNavigate('home')}
           className="w-9 h-9 rounded-lg bg-surface-card border border-border-strong flex items-center justify-center text-primary active:scale-95 transition"
           type="button"
           aria-label={str('Back', 'Ddayo')}
         >
          <span className="material-symbols-outlined text-lg">arrow_back</span>
        </button>
        <div>
          <h1 className="font-bold text-primary">{str('Help & Support', 'Obuyambi')}</h1>
          <p className="text-xs text-text-muted">{str('Answers in English & Luganda', 'Tuddamu mu Luganda ne mu Lungereza')}</p>
        </div>
      </div>

      <a
        href={`https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(supportMessage)}`}
        target="_blank"
        rel="noreferrer"
        className="flex items-center gap-3 bg-secondary text-white rounded-xl p-4 shadow-sm active:scale-[0.99]"
      >
        <span className="material-symbols-outlined text-[28px]">support_agent</span>
        <span>
           <span className="block font-bold text-sm">{str('Chat with support on WhatsApp', 'Yogera naffe ku WhatsApp')}</span>
           <span className="block text-xs opacity-80">0727 790 003 · {str('Mon–Sat, 8am–6pm', 'Bbalaza–Lwamukaaga, 8:00–18:00')}</span>
        </span>
      </a>

      {/* Practice mode: safe play-money group for first-time smartphone users */}
      <section className="bg-[#FFF8E1] border-2 border-[#EAB308] rounded-xl p-4 space-y-2">
        <h2 className="font-bold text-sm text-primary flex items-center gap-1.5">
          <span className="material-symbols-outlined text-[20px]">sports_esports</span>
           {str('Try first with play money', 'Sooka ogezese ne ssente z’okuzannya')}
        </h2>
        <p className="text-xs text-text-muted leading-relaxed">
          {str(
            'New to apps? Open a fake 5-member group. Record shares, repay a loan, seal a meeting — nothing real moves. Your real group is saved and restored.',
             'Oli mupya ku App? Ggulawo ekibiina eky’okugezesa ekya bammemba 5. Wandiika emigabo, sasula ebbanja, ggalawo olukiiko — tewali kya ddala kikwatibwako. Ekibiina kyo ekituufu kiterekebwa era kikuddizibwa.'
          )}
        </p>
        {isPractice ? (
          <button
            type="button"
            onClick={onExitPractice}
            className="w-full min-h-[52px] bg-primary text-white rounded-lg font-bold text-sm active:scale-[0.99]"
          >
             {str('Exit practice → back to my real group', 'Fuluma mu kwegezaamu → ddayo ku kibiina kyange')}
          </button>
        ) : (
          <button
            type="button"
            onClick={onEnterPractice}
            className="w-full min-h-[52px] bg-[#EAB308] text-primary rounded-lg font-bold text-sm active:scale-[0.99]"
          >
             {str('Open practice group (free, safe)', 'Ggulawo ekibiina eky’okwegezaamu (bwereere, tewali bulabe)')}
          </button>
        )}
      </section>

      {/* Confidential fraud report — leaves no trace on this phone */}
      <section className="bg-status-bad-bg/40 border-2 border-status-bad-tx/40 rounded-xl p-4 space-y-2.5">
        <h2 className="font-bold text-sm text-status-bad-tx flex items-center gap-1.5">
          <span className="material-symbols-outlined text-[20px]">report</span>
          {str('Report a problem — privately', 'Loopa ekizibu — mu kyama')}
        </h2>
        <p className="text-xs text-text-muted leading-relaxed">
          {str(
            'Money missing? Wrong balance? Goes straight to VSLA UG support on WhatsApp. Nothing is saved on this phone.',
            'Ssente zibula? Balansi nkyamu? Kigenda butereevu ku bayambi ba VSLA UG ku WhatsApp. Tewali kiterekebwa ku ssimu eno.'
          )}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {FRAUD_CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setFraudCat(c.id)}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition ${
                fraudCat === c.id ? 'bg-status-bad-tx text-white shadow' : 'bg-white border border-border-strong text-on-surface'
              }`}
            >
               {fraudCategoryLabels[c.id]}
            </button>
          ))}
        </div>
        <textarea
          value={fraudDetails}
          onChange={(e) => setFraudDetails(e.target.value)}
           rows={2}
           maxLength={500}
           placeholder={str('What happened? (optional, max 500)', 'Kiki ekyabaddewo? (si kya buwaze, ennukuta 500)')}
           aria-label={str('What happened?', 'Kiki ekyabaddewo?')}
          className="w-full border border-border-strong rounded-lg px-3 py-2 text-xs bg-white"
        />
        <button
          type="button"
          onClick={() => setFraudNamed(!fraudNamed)}
          className={`w-full min-h-[44px] rounded-lg text-xs font-bold border transition ${
            fraudNamed ? 'bg-primary-container text-white border-primary-container' : 'bg-white border-border-strong text-text-muted'
          }`}
        >
          {fraudNamed
             ? str(`✓ Sending as ${reporterName || 'member'}`, `✓ Oweereza nga ${reporterName || 'member'}`)
            : str('Stay anonymous (recommended)', 'Sigala mu kyama (kye tuwa amagezi)')}
        </button>
        <a
          href={fraudLink}
          target="_blank"
          rel="noreferrer"
          onClick={() => {
            setFraudSent(true);
            setFraudDetails('');
            setTimeout(() => setFraudSent(false), 4000);
          }}
          className="block text-center w-full py-3 bg-status-bad-tx text-white rounded-lg font-bold text-sm active:scale-[0.99]"
        >
           {fraudSent ? str('✓ Opened WhatsApp — send it there', '✓ WhatsApp egguse — kiweereze eyo') : str('Send report on WhatsApp', 'Weereza okuloopa ku WhatsApp')}
        </a>
      </section>

      <section className="space-y-2">
        {faqs.map((f, i) => (
          <div key={i} className="bg-surface-card border border-border-line rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => setOpen(open === i ? null : i)}
              className="w-full flex items-center justify-between gap-2 p-3.5 text-left"
            >
              <span className="text-xs font-bold text-primary">{f.q}</span>
              <span className="material-symbols-outlined text-text-muted text-[18px] shrink-0">
                {open === i ? 'expand_less' : 'expand_more'}
              </span>
            </button>
            {open === i && (
              <div className="px-3.5 pb-3.5 space-y-2.5">
                <p className="text-xs text-text-muted leading-relaxed">{f.a}</p>
                <SpeakButton text={f.a} label="Read aloud" />
              </div>
            )}
          </div>
        ))}
      </section>
    </main>
  );
};
