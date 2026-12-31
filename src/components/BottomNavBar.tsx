import React, { useState } from 'react';
import { Language, MainTab, ScreenId } from '../types';
import { getTranslations } from '../i18n/translations';

interface BottomNavBarProps {
  activeTab: MainTab;
  onTabChange: (tab: MainTab) => void;
  pendingApprovalsCount: number;
  onNavigateScreen: (screen: ScreenId) => void;
  language?: Language;
  /** Simple Mode: 4 tabs for the Friday loop. Default ON. */
  simpleMode?: boolean;
  /** Member-role users get 4 personal tabs instead of the officer loop. */
  role?: string;
  /** Officer powers — hide modules the signed-in user may not touch. */
  permissions?: {
    canLockBox: boolean;
    canApproveLoans: boolean;
    canManageBackups: boolean;
  };
}

export const BottomNavBar: React.FC<BottomNavBarProps> = ({
  activeTab,
  onTabChange,
  pendingApprovalsCount,
  onNavigateScreen,
  language = 'EN',
  simpleMode = true,
  role = 'secretary',
  permissions,
}) => {
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const t = getTranslations(language);
  const str = (en: string, lu: string) => (language === 'LU' ? lu : en);
  const isMember = role === 'member';
  // Officer-only modules stay invisible to members (they also 403 server-side).
  const canLock = permissions?.canLockBox ?? !isMember;
  const canApprove = permissions?.canApproveLoans ?? !isMember;
  const canBackup = permissions?.canManageBackups ?? !isMember;

  const tabBtn = (
    tab: MainTab,
    screen: ScreenId,
    icon: string,
    label: string,
    badge?: number
  ) => (
    <button
      onClick={() => {
        onTabChange(tab);
        onNavigateScreen(screen);
      }}
      className={`relative flex flex-col items-center justify-center px-2 py-1 min-h-[52px] min-w-[56px] rounded-2xl transition-colors active:scale-95 ${
        activeTab === tab
          ? 'bg-primary text-lime shadow-sm'
          : 'text-text-muted hover:bg-surface-container-low'
      }`}
      type="button"
    >
      {activeTab === tab && (
        <span className="absolute top-0.5 left-1/2 -translate-x-1/2 w-8 h-1 rounded-full bg-lime" aria-hidden="true" />
      )}
      <span
        className="material-symbols-outlined text-[24px]"
        style={{ fontVariationSettings: activeTab === tab ? "'FILL' 1" : "'FILL' 0" }}
      >
        {icon}
      </span>
      <span className={`tracking-tight mt-0.5 text-xs ${activeTab === tab ? 'font-bold' : 'font-semibold'}`}>{label}</span>
      {badge !== undefined && badge > 0 && (
        <span className="absolute top-1 right-1 flex items-center justify-center min-w-4 h-4 px-0.5 rounded-full bg-status-warn-bg text-status-warn-tx font-bold text-[10px] border border-[#FDE68A]">
          {badge}
        </span>
      )}
    </button>
  );

  const handleMoreClick = () => {
    setShowMoreMenu(!showMoreMenu);
  };

  const handleSelectMoreOption = (screen: ScreenId, tab: MainTab) => {
    setShowMoreMenu(false);
    onTabChange(tab);
    onNavigateScreen(screen);
  };
  const moduleSheet = showMoreMenu ? (
    <div
      className="fixed inset-0 bg-black/40 z-50 flex items-end justify-center"
      onClick={() => setShowMoreMenu(false)}
    >
      <div
        className="w-full max-w-lg max-h-[calc(100dvh-5rem)] overflow-y-auto overscroll-contain bg-surface-card rounded-t-2xl p-4 space-y-2.5 shadow-2xl border-t border-border-line mb-16 animate-in slide-in-from-bottom duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-12 h-1 bg-border-strong rounded-full mx-auto mb-2" />
        <div className="flex items-center justify-between pb-2 border-b border-border-line">
          <span className="font-bold text-primary text-headline-sm">
            {language === 'LU'
              ? 'Ebirala'
               : 'More'}
          </span>
          <button
            onClick={() => setShowMoreMenu(false)}
            className="text-text-muted hover:text-primary p-1"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5 pt-1 leading-snug">
          <button
            onClick={() => handleSelectMoreOption('member_home', 'members')}
            className="col-span-2 p-3 text-left rounded-xl bg-lime-soft border-2 border-lime-soft hover:border-secondary active:bg-surface-container transition-all flex items-start gap-2.5 shadow-sm"
          >
            <div className="w-9 h-9 rounded-lg bg-primary text-lime flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]">account_circle</span>
            </div>
            <div>
              <span className="font-bold text-sm block text-primary">
                {language === 'LU' ? 'Akawunti yange' : 'My Account'}
              </span>
              <span className="text-[11px] text-text-muted">
                 {str('My savings, loans & businesses', 'Eby’okutereka, amabanja ne bizinensi byange')}
              </span>
            </div>
          </button>
          <p className="col-span-2 text-[11px] font-bold uppercase tracking-wider text-text-muted pt-1">{language === 'LU' ? 'Ssente' : 'Money'}</p>
          <button
            onClick={() => handleSelectMoreOption('welfare_fund', 'more')}
            className="p-3 text-left rounded-lg bg-canvas-bg border border-border-line hover:border-primary active:bg-surface-container transition-all flex items-start gap-2.5"
          >
            <div className="w-9 h-9 rounded-lg bg-status-ok-bg text-secondary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]">health_and_safety</span>
            </div>
            <div>
              <span className="font-bold text-sm block text-primary">
                {t.home.welfareFund}
              </span>
              <span className="text-[11px] text-text-muted">
                 {str('Emergency fund', 'Obuyambi')}
              </span>
            </div>
          </button>
          {canApprove && (
          <button
            onClick={() => handleSelectMoreOption('share_out', 'more')}
            className="p-3 text-left rounded-lg bg-canvas-bg border border-border-line hover:border-primary active:bg-surface-container transition-all flex items-start gap-2.5"
          >
            <div className="w-9 h-9 rounded-lg bg-[#FEF3C7] text-status-warn-tx flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]">account_balance_wallet</span>
            </div>
            <div>
              <span className="font-bold text-sm block text-primary">
                 {str('Share-out', 'Okugabana')}
              </span>
              <span className="text-[11px] text-text-muted">
                 {str('Dividends & payouts', 'Amagoba n’okusasulwa')}
              </span>
            </div>
          </button>
          )}
          <button
            onClick={() => handleSelectMoreOption('momo_push', 'meetings')}
            className="p-3 text-left rounded-lg bg-canvas-bg border border-border-line hover:border-primary active:bg-surface-container transition-all flex items-start gap-2.5"
          >
            <div className="w-9 h-9 rounded-lg bg-[#FEF9C3] text-[#854D0E] flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]">send_to_mobile</span>
            </div>
            <div>
              <span className="font-bold text-sm block text-primary">
                 {str('Send MoMo', 'Weereza MoMo')}
              </span>
               <span className="text-[11px] text-text-muted">{str('MTN & Airtel Money', 'MTN ne Airtel Money')}</span>
            </div>
          </button>
          <button
            onClick={() => handleSelectMoreOption('shop', 'shop')}
            className="p-3 text-left rounded-lg bg-canvas-bg border border-border-line hover:border-primary active:bg-surface-container transition-all flex items-start gap-2.5"
          >
            <div className="w-9 h-9 rounded-lg bg-[#FEF3C7] text-status-warn-tx flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]">storefront</span>
            </div>
            <div>
              <span className="font-bold text-sm block text-primary">
                {language === 'LU' ? 'Edduuka'  : 'Group Shop'}
              </span>
              <span className="text-[11px] text-text-muted">
                {language === 'LU' ? 'Ebintu, ebitundiddwa n’amagoba'  : 'Stock, sales & profit'}
              </span>
            </div>
          </button>
          <button
            onClick={() => handleSelectMoreOption('reports', 'more')}
            className="p-3 text-left rounded-lg bg-canvas-bg border border-border-line hover:border-primary active:bg-surface-container transition-all flex items-start gap-2.5"
          >
            <div className="w-9 h-9 rounded-lg bg-surface-container text-secondary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]">bar_chart</span>
            </div>
            <div>
              <span className="font-bold text-sm block text-primary">
                {language === 'LU' ? 'Lipoota z’ensimbi'  : 'Financial Reports'}
              </span>
              <span className="text-[11px] text-text-muted">
                 {str('Arrears, exports & health', 'Ebbanja erikeereye, lipoota n’embeera y’ekibiina')}
              </span>
            </div>
          </button>
          <p className="col-span-2 text-[11px] font-bold uppercase tracking-wider text-text-muted pt-1">{language === 'LU' ? 'Ekibiina' : 'Group'}</p>
          {!isMember && (
          <button
            onClick={() => handleSelectMoreOption('constitution_fines', 'more')}
            className="p-3 text-left rounded-lg bg-canvas-bg border border-border-line hover:border-primary active:bg-surface-container transition-all flex items-start gap-2.5"
          >
            <div className="w-9 h-9 rounded-lg bg-surface-container text-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]">gavel</span>
            </div>
            <div>
              <span className="font-bold text-sm block text-primary">
                 {str('Constitution & fines', 'Ssemateeka n’engassi')}
              </span>
              <span className="text-[11px] text-text-muted">
                 {str('Rules & penalties', 'Amateeka n’engassi')}
              </span>
            </div>
          </button>
          )}
          {canLock && (
          <button
            onClick={() => handleSelectMoreOption('meeting_close', 'meetings')}
            className="p-3 text-left rounded-lg bg-canvas-bg border border-border-line hover:border-primary active:bg-surface-container transition-all flex items-start gap-2.5"
          >
            <div className="w-9 h-9 rounded-lg bg-primary text-white flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]">lock_reset</span>
            </div>
            <div>
              <span className="font-bold text-sm block text-primary">
                {language === 'LU' ? 'Ggalawo ebokisi'  : 'Close Box'}
              </span>
              <span className="text-[11px] text-text-muted">
                {language === 'LU' ? 'Bala ssente osibe'  : 'Reconcile & Padlock'}
              </span>
            </div>
          </button>
          )}
          {!isMember && (
            <button
              onClick={() => handleSelectMoreOption('audio_broadcast', 'meetings')}
              className="p-3 text-left rounded-lg bg-canvas-bg border border-border-line hover:border-primary active:bg-surface-container transition-all flex items-start gap-2.5"
            >
              <div className="w-9 h-9 rounded-lg bg-primary-container text-white flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[20px]">volume_up</span>
              </div>
              <div>
                <span className="font-bold text-sm block text-primary">
                   {str('Audio broadcast', 'Okulanga mu ddoboozi')}
                </span>
                <span className="text-[11px] text-text-muted">
                   {str('Voice summary', 'Obufunze mu ddoboozi')}
                </span>
              </div>
            </button>
          )}
          {!isMember && (
          <button
            onClick={() => handleSelectMoreOption('users', 'more')}
            className="p-3 text-left rounded-lg bg-canvas-bg border border-border-line hover:border-primary active:bg-surface-container transition-all flex items-start gap-2.5"
          >
            <div className="w-9 h-9 rounded-lg bg-blue-100 text-blue-800 flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]">group</span>
            </div>
            <div>
              <span className="font-bold text-sm block text-primary">
                {language === 'LU' ? 'Abakozesa'  : 'Users & Roles'}
              </span>
              <span className="text-[11px] text-text-muted">
                 {str('Logins & permissions', 'Okuyingira n’obuyinza')}
              </span>
            </div>
          </button>
          )}
          {!isMember && (
          <button
            onClick={() => handleSelectMoreOption('group_settings', 'more')}
            className="p-3 text-left rounded-lg bg-canvas-bg border border-border-line hover:border-primary active:bg-surface-container transition-all flex items-start gap-2.5"
          >
            <div className="w-9 h-9 rounded-lg bg-slate-200 text-slate-800 flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]">settings</span>
            </div>
            <div>
              <span className="font-bold text-sm block text-primary">
                 {str('Group settings', 'Enteekateeka z’ekibiina')}
              </span>
              <span className="text-[11px] text-text-muted">
                 {str('Name, shares, welfare', 'Erinnya, emigabo, obuyambi')}
              </span>
            </div>
          </button>
          )}
          {canBackup && (
          <button
            onClick={() => handleSelectMoreOption('backup', 'more')}
            className="col-span-2 p-3 text-left rounded-lg bg-status-ok-bg/30 border-2 border-secondary/50 hover:border-secondary active:bg-surface-container transition-all flex items-start gap-2.5 shadow-sm"
          >
            <div className="w-9 h-9 rounded-lg bg-secondary text-white flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]">cloud_sync</span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm block text-primary">
                  {t.home.backupAudit}
                </span>
                <span className="px-1.5 py-0.2 rounded bg-secondary text-white text-[10px] font-mono font-bold">
                  SYNC
                </span>
              </div>
              <span className="text-[11px] text-text-muted">
                {t.home.backupAuditSub}
              </span>
            </div>
          </button>
          )}
          <p className="col-span-2 text-[11px] font-bold uppercase tracking-wider text-text-muted pt-1">{language === 'LU' ? 'Obuyambi' : 'Help'}</p>
          <button
            onClick={() => handleSelectMoreOption('help', 'more')}
            className="p-3 text-left rounded-lg bg-canvas-bg border border-border-line hover:border-primary active:bg-surface-container transition-all flex items-start gap-2.5"
          >
            <div className="w-9 h-9 rounded-lg bg-surface-container-low text-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]">help</span>
            </div>
            <div>
              <span className="font-bold text-sm block text-primary">
                {language === 'LU' ? 'Obuyambi n’okubuuza'  : 'Help & Support'}
              </span>
              <span className="text-[11px] text-text-muted">
                {language === 'LU' ? 'Ebibuuzo ne WhatsApp'  : 'FAQs & WhatsApp'}
              </span>
            </div>
          </button>
          <button
            onClick={() => handleSelectMoreOption('about', 'more')}
            className="p-3 text-left rounded-lg bg-canvas-bg border border-border-line hover:border-primary active:bg-surface-container transition-all flex items-start gap-2.5"
          >
            <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]">info</span>
            </div>
            <div>
              <span className="font-bold text-sm block text-primary">
                {language === 'LU' ? 'Ebikwata ku App'  : 'About the App'}
              </span>
              <span className="text-[11px] text-text-muted">
                 {str('What it does & install', 'Ky’ekola n’engeri y’okugiteeka ku ssimu')}
              </span>
            </div>
          </button>
          <button
            onClick={() => handleSelectMoreOption('legal', 'more')}
            className="p-3 text-left rounded-lg bg-canvas-bg border border-border-line hover:border-primary active:bg-surface-container transition-all flex items-start gap-2.5"
          >
            <div className="w-9 h-9 rounded-lg bg-surface-container-high text-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]">policy</span>
            </div>
            <div>
              <span className="font-bold text-sm block text-primary">
                {language === 'LU' ? 'Amateeka n’eby’ekyama' : 'Terms & privacy'}
              </span>
              <span className="text-[11px] text-text-muted">
                {language === 'LU' ? 'Amateeka, eby’ekyama ne ssemateeka'  : 'Terms, privacy, bylaws'}
              </span>
            </div>
          </button>
        </div>
      </div>
    </div>
  ) : null;

  // ---- SIMPLE MODE: Home + Meeting + Members + Approvals + More sheet. ----
  // Four things, four taps. Everything else lives one tap away in the sheet,
  // so nothing is lost — it just stops crowding the Friday loop.
  // Members get a personal loop instead: My Account + Shop + Loan + Help.
  if (simpleMode) {
    if (isMember) {
      const lu = language === 'LU';
      return (
        <nav
           aria-label={str('Main mobile navigation', 'Menu y’essimu') }
          className="fixed bottom-0 left-0 w-full z-50 bg-surface-card border-t border-border-line shadow-[0px_-2px_10px_rgba(0,0,0,0.06)]"
        >
          <div className="max-w-lg mx-auto flex justify-around items-center px-1 py-1.5">
            {tabBtn('members', 'member_home', 'account_circle', lu ? 'Akawunti yange' : 'My Account')}
            {tabBtn('shop', 'shop', 'storefront', lu ? 'Edduuka' : 'Shop')}
            {tabBtn('loans', 'new_loan', 'add_card', lu ? 'Amabanja' : 'Loan')}
            {tabBtn('more', 'help', 'help', lu ? 'Obuyambi' : 'Help')}
          </div>
        </nav>
      );
    }
    return (
      <>
        <nav
          aria-label="Main Mobile Navigation"
          className="fixed bottom-0 left-0 w-full z-50 bg-surface-card border-t border-border-line shadow-[0px_-2px_10px_rgba(0,0,0,0.06)]"
        >
          <div className="max-w-lg mx-auto flex justify-around items-center px-1 py-1.5">
            {tabBtn('home', 'home', 'home', t.nav.home)}
            {tabBtn('meetings', 'meeting_wizard', 'event', t.nav.meetings)}
            {tabBtn('members', 'member_passbook', 'groups', t.nav.members)}
            {tabBtn('approvals', 'approvals', 'rule', t.nav.approvals, pendingApprovalsCount)}
            <button
              type="button"
              onClick={handleMoreClick}
              aria-label={str('More', 'Ebirala')}
              aria-expanded={showMoreMenu}
              className={`relative flex flex-col items-center justify-center px-2 py-1 min-h-[52px] min-w-[56px] rounded-2xl transition-colors active:scale-95 ${
                showMoreMenu ? 'bg-primary text-lime shadow-sm' : 'text-text-muted hover:bg-surface-container-low'
              }`}
            >
              <span className="material-symbols-outlined text-[24px]">menu</span>
              <span className="tracking-tight mt-0.5 text-xs font-semibold">
                {str('More', 'Ebirala')}
              </span>
              {pendingApprovalsCount > 0 && (
                <span className="absolute top-1 right-1 flex items-center justify-center min-w-4 h-4 px-0.5 rounded-full bg-status-warn-bg text-status-warn-tx font-bold text-[10px] border border-[#FDE68A]">
                  {pendingApprovalsCount}
                </span>
              )}
            </button>
          </div>
        </nav>
        {moduleSheet}
      </>
    );
  }



  return (
    <>
      {moduleSheet}

      {/* Sticky Bottom Navigation Bar */}
      <nav
        aria-label="Main Mobile Navigation"
        className="fixed bottom-0 left-0 w-full z-50 bg-surface-card border-t border-border-line shadow-[0px_-2px_10px_rgba(0,0,0,0.06)]"
      >
        <div className="max-w-lg mx-auto flex justify-around items-center px-2 py-1.5 h-16">
          {/* Tab 1: Home */}
          <button
            onClick={() => {
              onTabChange('home');
              onNavigateScreen('home');
            }}
            className={`relative flex flex-col items-center justify-center px-2 py-1 min-h-[44px] min-w-[44px] rounded-2xl transition-colors active:scale-95 ${
              activeTab === 'home'
                ? 'bg-primary text-lime shadow-sm'
                : 'text-text-muted hover:bg-surface-container-low'
            }`}
            type="button"
          >
            {activeTab === 'home' && (
              <span className="absolute top-0.5 left-1/2 -translate-x-1/2 w-8 h-1 rounded-full bg-lime" aria-hidden="true" />
            )}
            <span
              className="material-symbols-outlined text-[22px]"
              style={{ fontVariationSettings: activeTab === 'home' ? "'FILL' 1" : "'FILL' 0" }}
            >
              home
            </span>
            <span className="text-label-sm font-label-sm font-semibold tracking-tight mt-0.5">
              {t.nav.home}
            </span>
          </button>

          {/* Tab 2: Meetings — guided wizard (step-by-step, village-proof) */}
          <button
            onClick={() => {
              onTabChange('meetings');
              onNavigateScreen('meeting_wizard');
            }}
            className={`relative flex flex-col items-center justify-center px-2 py-1 min-h-[44px] min-w-[44px] rounded-2xl transition-colors active:scale-95 ${
              activeTab === 'meetings'
                ? 'bg-primary text-lime shadow-sm'
                : 'text-text-muted hover:bg-surface-container-low'
            }`}
            type="button"
          >
            {activeTab === 'meetings' && (
              <span className="absolute top-0.5 left-1/2 -translate-x-1/2 w-8 h-1 rounded-full bg-lime" aria-hidden="true" />
            )}
            <span
              className="material-symbols-outlined text-[22px]"
              style={{ fontVariationSettings: activeTab === 'meetings' ? "'FILL' 1" : "'FILL' 0" }}
            >
              event
            </span>
            <span className="text-label-sm font-label-sm font-semibold tracking-tight mt-0.5">
              {t.nav.meetings}
            </span>
          </button>

          {/* Tab 3: Members / Passbook */}
          <button
            onClick={() => {
              onTabChange('members');
              onNavigateScreen('member_passbook');
            }}
            className={`relative flex flex-col items-center justify-center px-2 py-1 min-h-[44px] min-w-[44px] rounded-2xl transition-colors active:scale-95 ${
              activeTab === 'members'
                ? 'bg-primary text-lime shadow-sm'
                : 'text-text-muted hover:bg-surface-container-low'
            }`}
            type="button"
          >
            {activeTab === 'members' && (
              <span className="absolute top-0.5 left-1/2 -translate-x-1/2 w-8 h-1 rounded-full bg-lime" aria-hidden="true" />
            )}
            <span
              className="material-symbols-outlined text-[22px]"
              style={{ fontVariationSettings: activeTab === 'members' ? "'FILL' 1" : "'FILL' 0" }}
            >
              groups
            </span>
            <span className="text-label-sm font-label-sm font-semibold tracking-tight mt-0.5">
              {t.nav.members}
            </span>
          </button>

          {/* Tab 4: Group Shop (ventures live here — loan requests stay one tap away on Home) */}
          <button
            onClick={() => {
              onTabChange('shop');
              onNavigateScreen('shop');
            }}
            className={`relative flex flex-col items-center justify-center px-2 py-1 min-h-[44px] min-w-[44px] rounded-2xl transition-colors active:scale-95 ${
              activeTab === 'shop'
                ? 'bg-primary text-lime shadow-sm'
                : 'text-text-muted hover:bg-surface-container-low'
            }`}
            type="button"
          >
            {activeTab === 'shop' && (
              <span className="absolute top-0.5 left-1/2 -translate-x-1/2 w-8 h-1 rounded-full bg-lime" aria-hidden="true" />
            )}
            <span
              className="material-symbols-outlined text-[22px]"
              style={{ fontVariationSettings: activeTab === 'shop' ? "'FILL' 1" : "'FILL' 0" }}
            >
              storefront
            </span>
            <span className="text-label-sm font-label-sm font-semibold tracking-tight mt-0.5">
              {language === 'LU' ? 'Edduuka' : 'Shop'}
            </span>
          </button>

          {/* Tab 5: Approvals / Review Queue */}
          <button
            onClick={() => {
              onTabChange('approvals');
              onNavigateScreen('approvals');
            }}
            className={`relative flex flex-col items-center justify-center px-2 py-1 min-h-[44px] min-w-[44px] rounded-2xl transition-colors active:scale-95 ${
              activeTab === 'approvals'
                ? 'bg-primary text-lime shadow-sm'
                : 'text-text-muted hover:bg-surface-container-low'
            }`}
            type="button"
          >
            {activeTab === 'approvals' && (
              <span className="absolute top-0.5 left-1/2 -translate-x-1/2 w-8 h-1 rounded-full bg-lime" aria-hidden="true" />
            )}
            <span
              className="material-symbols-outlined text-[22px]"
              style={{ fontVariationSettings: activeTab === 'approvals' ? "'FILL' 1" : "'FILL' 0" }}
            >
              rule
            </span>
            <span className="text-label-sm font-label-sm font-semibold tracking-tight mt-0.5">
              {t.nav.approvals}
            </span>
            {pendingApprovalsCount > 0 && (
              <span className="absolute top-1 right-1 flex items-center justify-center w-4 h-4 rounded-full bg-status-warn-bg text-status-warn-tx font-bold text-[10px] border border-[#FDE68A]">
                {pendingApprovalsCount}
              </span>
            )}
          </button>

          {/* Tab 6: More / Menu drawer */}
          <button
            onClick={handleMoreClick}
            className={`relative flex flex-col items-center justify-center px-2 py-1 min-h-[44px] min-w-[44px] rounded-2xl transition-colors active:scale-95 ${
              activeTab === 'more'
                ? 'bg-primary text-lime shadow-sm'
                : 'text-text-muted hover:bg-surface-container-low'
            }`}
            type="button"
            title={t.nav.more}
          >
            {activeTab === 'more' && (
              <span className="absolute top-0.5 left-1/2 -translate-x-1/2 w-8 h-1 rounded-full bg-lime" aria-hidden="true" />
            )}
            <span className="material-symbols-outlined text-[22px]">menu</span>
            <span className="text-label-sm font-label-sm font-semibold tracking-tight mt-0.5">
              {t.nav.more}
            </span>
          </button>
        </div>
      </nav>
    </>
  );
};
