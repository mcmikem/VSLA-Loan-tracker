import React, { useEffect, useState } from 'react';
import type { Language } from '../types';
import { dismissInstall, install, installWay, onInstallChange } from '../utils/install';

export const InstallCard: React.FC<{ language: Language }> = ({ language }) => {
  const [way, setWay] = useState(installWay);
  const [copied, setCopied] = useState(false);
  useEffect(() => onInstallChange(() => setWay(installWay())), []);
  if (!way) return null;

  const str = (en: string, lu: string) => (language === 'LU' ? lu : en);
  const how = {
    prompt: str('Opens like any app, even without internet.', 'Egguka nga app endala zonna, ne bw’oba tolina yintaneeti.'),
    ios: str(
      'Tap the Share button, then “Add to Home Screen”. Open the new icon and sign in again.',
      'Nyiga “Share”, olwo “Add to Home Screen”. Ggulawo akabonero akapya oyingire nate.'
    ),
    browser: str('To add it to your phone, open this page in Chrome or Safari.', 'Okugiteeka ku ssimu yo, ggulira olupapula luno mu Chrome oba Safari.'),
  }[way];

  return (
    <aside className="no-print w-full bg-surface-card border-b border-border-line px-4 py-2 flex items-center gap-3" aria-label={str('Add to your phone', 'Teeka ku ssimu yo')}>
      <img src="/icon-192.png" alt="" className="w-10 h-10 rounded-xl shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-primary">{str('Add VSLA UG to your phone', 'Teeka VSLA UG ku ssimu yo')}</p>
        <p className="text-xs text-text-muted">{how}</p>
      </div>
      {way === 'prompt' && (
        <button type="button" onClick={() => void install()} className="min-h-[48px] px-4 rounded-full bg-primary text-white text-sm font-bold shrink-0">
          {str('Add', 'Teekako')}
        </button>
      )}
      {way === 'browser' && (
        <button
          type="button"
          onClick={() => void navigator.clipboard?.writeText(window.location.href).then(() => setCopied(true)).catch(() => {})}
          className="min-h-[48px] px-4 rounded-full bg-primary text-white text-sm font-bold shrink-0"
        >
          {copied ? str('Copied', 'Ekoppeddwa') : str('Copy link', 'Koppa linki')}
        </button>
      )}
      <button type="button" onClick={dismissInstall} aria-label={str('Not now', 'Si kati')} className="min-h-[48px] min-w-[40px] shrink-0 text-text-muted">
        <span className="material-symbols-outlined">close</span>
      </button>
    </aside>
  );
};
