import React, { useState } from 'react';
import { Language, ScreenId } from '../types';

interface LegalViewProps {
  onNavigate: (screen: ScreenId) => void;
  language?: Language;
  groupName?: string;
}

/**
 * Upgrade #9 — Terms of Service, Privacy Policy and model VSLA
 * Constitution, required before real groups can adopt the platform.
 */
export const LegalView: React.FC<LegalViewProps> = ({
  onNavigate,
  language = 'EN',
  groupName = 'Bakwata Savings Group',
}) => {
  const [tab, setTab] = useState<'terms' | 'privacy' | 'constitution'>('terms');
  const str = (en: string, lu: string) => language === 'LU' ? lu : en;
  const displayGroupName = groupName === 'Savings Group' ? str('Savings Group', 'Ekibiina eky’okutereka') : groupName;

  const pill = (active: boolean) =>
    `flex-1 py-2 px-2 rounded-lg text-xs font-bold transition ${
      active ? 'bg-primary-container text-white shadow-sm' : 'text-text-muted hover:text-primary'
    }`;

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
          <h1 className="font-bold text-primary">{str('Legal & Constitution', 'Amateeka ne Ssemateeka')}</h1>
           <p className="text-xs text-text-muted">{displayGroupName}</p>
        </div>
      </div>

      <div className="flex bg-surface-card p-1 rounded-xl border border-border-strong">
        <button type="button" onClick={() => setTab('terms')} className={pill(tab === 'terms')}>
           {str('Terms', 'Amateeka')}
        </button>
        <button type="button" onClick={() => setTab('privacy')} className={pill(tab === 'privacy')}>
           {str('Privacy', 'Eby’ekyama')}
        </button>
        <button
          type="button"
          onClick={() => setTab('constitution')}
          className={pill(tab === 'constitution')}
        >
           {str('Constitution', 'Ssemateeka')}
        </button>
      </div>

      <section className="bg-surface-card rounded-xl border border-border-line p-4 shadow-sm text-xs text-on-surface space-y-3 leading-relaxed">
        {tab === 'terms' && language === 'LU' && (
          <>
            <h2 className="font-bold text-sm text-primary">Amateeka g’okukozesa</h2>
            <p>1. <strong>Obuvunaanyizibwa bw’ekibiina.</strong> VSLA UG kikozesebwa kuwandiika biwandiiko buwandiisi. Okukuuma ssente, okusalawo ku mabanja n’okugonjoola enkaayana bisigala mu mikono gy’ekibiina n’abakungu baakyo abaalondebwa.</p>
            <p>2. <strong>Ebiwandiiko ebituufu.</strong> Omuwandiisi n’omuwanika balina okuwandiika amazima ku buli kikolebwa mu lukiiko. Okuwandiika eby’obulimba mu bugenderevu kumenya ssemateeka w’ekibiina.</p>
            <p>3. <strong>Ebikukwatako.</strong> Ebiwandiiko biterekebwa ku ssimu yo era, bwe kiba kiteekeddwako, ne biweerezebwa mu tterekero ly’ekibiina ery’ekyama. Funanga backup buli kiseera mu Backup &amp; Audit.</p>
            <p>4. <strong>Enkozesa ennungi.</strong> Buli mmemba akawunti emu. Togabana PIN z’abakungu. Enkozesa embi gitegeeze ssentebe w’ekibiina.</p>
            <p>5. <strong>Obuliwo bw’empeereza.</strong> App ekola awatali yintaneeti; okuweereza ebiwandiiko kwetaaga yintaneeti. Tugezaako okubeerawo ebiseera ebisinga (99%), naye tetukakasa kintu ku plan ey’obwereere.</p>
            <p className="text-text-muted">Byasembayo okukyusibwa mu Septemba 2026 · Kampala, Uganda</p>
          </>
        )}
        {tab === 'terms' && language !== 'LU' && (
          <>
            <h2 className="font-bold text-sm text-primary">Terms of Service</h2>
            <p>1. <strong>Group responsibility.</strong> VSLA UG is a record-keeping tool. Cash custody, loan decisions and dispute resolution remain the responsibility of the savings group and its elected officers.</p>
            <p>2. <strong>Accurate records.</strong> Secretaries and treasurers must record transactions truthfully at meeting time. Deliberate falsification is a constitutional offence in your group.</p>
            <p>3. <strong>Your data.</strong> Records are stored on your device and, where enabled, synced to your group's private store. Export your backup regularly from Backup &amp; Audit.</p>
            <p>4. <strong>Fair use.</strong> One account per member. Do not share officer PINs. Report misuse to your group chairperson.</p>
            <p>5. <strong>Availability.</strong> The service works offline; sync requires connectivity. We aim for 99% availability but give no warranty for free plans.</p>
            <p className="text-text-muted">Last updated September 2026 · Kampala, Uganda</p>
          </>
        )}
        {tab === 'privacy' && language === 'LU' && (
          <>
            <h2 className="font-bold text-sm text-primary">Enkola ku by’ekyama</h2>
            <p>1. <strong>Bye tutereka.</strong> Amannya ga bammemba, ennamba z’essimu, eby’okutereka, amabanja n’ebiwandiiko by’enkiiko by’oyingiza. Tewali kulondoola wadde okukukolako profayilo y’obulango.</p>
            <p>2. <strong>Gye bibeera.</strong> Ku ssimu yo (bikola ne bwe wataba yintaneeti) ne mu tterekero ly’ekibiina, abakungu basobole okulaba ebitabo bye bimu.</p>
            <p>3. <strong>Ani abiraba.</strong> Bammemba b’ekibiina kyo bokka nga bayingidde mu akawunti zaabwe. Tetutunda bikwata ku bammemba.</p>
            <p>4. <strong>Eddembe lyo.</strong> Mmemba yenna asobola okusaba kkopi y’akatabo ke kalamba (Akatabo → Fayiro / Olupapula) n’asaba Omuwandiisi okugolola ensobi.</p>
            <p>5. <strong>Ebbanga lye bimala.</strong> Ebiwandiiko bisigalawo enziringana y’ekibiina yonna n’omwaka gumu ogw’okukebera, olwo Omuwandiisi n’asobola okubitereka ebbali.</p>
            <p className="text-text-muted">Bw’oba n’ekibuuzo, buuza Omuwandiisi oba Ssentebe w’ekibiina kyo.</p>
          </>
        )}
        {tab === 'privacy' && language !== 'LU' && (
          <>
            <h2 className="font-bold text-sm text-primary">Privacy Policy</h2>
            <p>1. <strong>What we store.</strong> Member names, phone numbers, savings, loans and meeting records you enter. No tracking cookies, no advertising profiles.</p>
            <p>2. <strong>Where it lives.</strong> On your phone (offline-first) and on the group's synced store so officers share the same books.</p>
            <p>3. <strong>Who sees it.</strong> Only members of your savings group via their signed-in accounts. We never sell member data.</p>
            <p>4. <strong>Your rights.</strong> Any member may request a full export of their passbook (Passbook → Record / Sheet) and may ask the secretary to correct errors.</p>
            <p>5. <strong>Retention.</strong> Records persist for the life of the group cycle plus one audit year, then may be archived by the secretary.</p>
            <p className="text-text-muted">Questions: ask your group secretary or chairperson.</p>
          </>
        )}
        {tab === 'constitution' && language === 'LU' && (
          <>
            <h2 className="font-bold text-sm text-primary">Ssemateeka wa VSLA ow’okulabirako (mumukyuse nga mulonda mu kibiina)</h2>
            <p><strong>Akawayiro 1 — Erinnya n’ekigendererwa.</strong> Ekibiina kikuŋŋaanya eby’okutereka buli wiiki, kiwola bammemba ku magoba agakkiriziganyiziddwako, era kiyamba bammemba abali mu bizibu eby’amangu okuva mu nsawo y’obuyambi.</p>
            <p><strong>Akawayiro 2 — Obwammemba.</strong> Buggulawo eri abantu abakulu ab’empisa ennungi, nga bakkiriziddwa abasinga obungi. Buli mmemba akatabo kamu. Okuvaamu kuba ku nkomerero ya nziringana ng’amaze okusasula amabanja.</p>
            <p><strong>Akawayiro 3 — Emigabo.</strong> Omuwendo gw’omugabo tegukyuka mu nziringana. Bammemba bagula emigabo 1–5 buli wiiki. Ebbanja erisinga liri emirundi 3 egy’eby’okutereka bya mmemba.</p>
            <p><strong>Akawayiro 4 — Amabanja.</strong> Ekisale kya 5% buli mwezi ku balansi esigaddeyo. Kyetaagisa abeeyimirira babiri. Alemererwa okusasula, ssente zisooka kuggyibwa ku beeyimirira be, olwo ne ku by’aterese.</p>
            <p><strong>Akawayiro 5 — Obuyambi.</strong> Buli mwezi buli mmemba awaayo ssente eziteereddwawo. Obuyambi tebusasulwa era bukkirizibwa abakungu olw’obulwadde, okufiirwa n’obubenje.</p>
            <p><strong>Akawayiro 6 — Ebokisi.</strong> Abakwasi b’ebisumuluzo basatu ab’enjawulo, ssente zibalibwa ne zikakasibwa, emikono ebiri buli lw’egguddwawo. Teggulwangawo ebweru w’olukiiko.</p>
            <p><strong>Akawayiro 7 — Engassi.</strong> Okukeerewa, obutajja awatali kwetonda, essimu okutaataaganya — ekibiina kye kiteekawo engassi ne ziteekebwa mu ebokisi.</p>
            <p><strong>Akawayiro 8 — Okugabana.</strong> Ku nkomerero y’enziringana ssente zonna n’amagoba zigabanyizibwa okusinziira ku migabo. Amabanja gasooka kusalibwako.</p>
            <p className="text-text-muted">Kyasalibwawo ekibiina · Kitaddwako emikono: Ssentebe, Omuwandiisi, Omuwanika.</p>
          </>
        )}
        {tab === 'constitution' && language !== 'LU' && (
          <>
            <h2 className="font-bold text-sm text-primary">Model VSLA Constitution (adapt in a group vote)</h2>
            <p><strong>Article 1 — Name &amp; purpose.</strong> The group pools weekly savings, lends to members at agreed interest, and supports members in emergencies through the welfare fund.</p>
            <p><strong>Article 2 — Membership.</strong> Open to adults of good standing admitted by majority vote. One passbook per member. Exit only at cycle end after clearing debts.</p>
            <p><strong>Article 3 — Shares.</strong> Share price is fixed per cycle. Members buy 1–5 shares weekly. Maximum loan is 3× a member's savings.</p>
            <p><strong>Article 4 — Loans.</strong> 5% monthly service charge on reducing balance. Two guarantors required. Defaulters lose guarantor cover first, then savings.</p>
            <p><strong>Article 5 — Welfare.</strong> Fixed monthly contribution. Grants are non-repayable and approved by officers for medical, bereavement and disaster cases.</p>
            <p><strong>Article 6 — The box.</strong> Three different keyholders, verified counts, dual signatures on every opening. Never open outside a meeting.</p>
            <p><strong>Article 7 — Fines.</strong> Late arrival, absence without apology, phone disruption — fines set by the group and collected into the box.</p>
            <p><strong>Article 8 — Share-out.</strong> At cycle end the full fund plus interest is divided pro-rata by shares. Debts are deducted first.</p>
            <p className="text-text-muted">Adopted by group resolution · signed by Chairperson, Secretary, Treasurer.</p>
          </>
        )}
      </section>
    </main>
  );
};
