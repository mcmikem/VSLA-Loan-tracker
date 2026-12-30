import React from 'react';
import type { AppNotification, Language, ScreenId, UserAccount } from '../types';

interface NotificationsViewProps {
  notifications: AppNotification[];
  currentUser: UserAccount;
  language: Language;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onOpen: (notification?: AppNotification) => void;
}

const iconFor = (kind: AppNotification['kind']): string => {
  if (kind === 'loan_request' || kind === 'welfare') return 'request_quote';
  if (kind === 'approval_code') return 'sms';
  if (kind === 'payout') return 'payments';
  if (kind === 'rejection') return 'cancel';
  return 'verified_user';
};

const labelFor = (kind: AppNotification['kind'], language: Language): string => {
  if (language === 'LU') {
    if (kind === 'loan_request') return 'Okusaba ebbanja';
    if (kind === 'welfare') return 'Okusaba obuyambi';
    if (kind === 'approval_code') return 'Koodi y’okukkiriza';
    if (kind === 'payout') return 'Okusasula kukakasiddwa';
    if (kind === 'rejection') return 'Okusaba kugaaniddwa';
    return 'Ebikwata ku kukkiriza';
  }
  if (kind === 'loan_request') return 'Loan request';
  if (kind === 'welfare') return 'Welfare request';
  if (kind === 'approval_code') return 'Phone approval code';
  if (kind === 'payout') return 'Payout confirmed';
  if (kind === 'rejection') return 'Request rejected';
  return 'Approval update';
};

const bodyFor = (kind: AppNotification['kind'], language: Language): string => {
  if (language !== 'LU') return '';
  if (kind === 'loan_request') return 'Kyetaagisa abakungu babiri okukkiriza.';
  if (kind === 'welfare') return 'Okusaba obuyambi kulinze abakungu.';
  if (kind === 'approval_code') return 'Koodi eno ekozesebwa ng’ekisumuluzo.';
  if (kind === 'payout') return 'Ssente zo zikakasiddwa.';
  if (kind === 'rejection') return 'Okusaba kugaaniddwa. Buuza Omuwandiisi w’ekibiina.';
  return 'Waliwo ekikyuse; soma ebisingawo.';
};

export const NotificationsView: React.FC<NotificationsViewProps> = ({
  notifications,
  currentUser,
  language,
  onMarkRead,
  onMarkAllRead,
  onOpen,
}) => {
  const isMember = currentUser.role === 'member';
  const title = language === 'LU' ? 'Amawulire' : 'Notifications';
  const empty = language === 'LU' ? 'Tewali mawulire.' : 'No notifications yet.';
  const markAll = language === 'LU' ? 'Teeka byonna nti bisomeddwa' : 'Mark all read';

  return (
    <main className="w-full max-w-lg mx-auto px-4 pt-4 flex-1 space-y-4 pb-12">
      <section className="bg-surface-card border border-border-line rounded-xl p-4 shadow-[0px_1px_3px_rgba(0,0,0,0.08)]">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-secondary text-[24px]">notifications</span>
            <h1 className="text-headline-lg font-headline-lg text-primary font-bold">{title}</h1>
          </div>
          {notifications.some((notification) => !notification.read) && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="min-h-[40px] px-3 rounded-lg border border-border-strong text-primary text-xs font-bold"
            >
              {markAll}
            </button>
          )}
        </div>
        <p className="text-xs text-text-muted mt-2">
          {language === 'LU'
            ? 'Amawulire ga kibiina kino era galabibwa akawunti eyingidde.'
            : 'Updates stay with this savings group and follow the signed-in account.'}
        </p>
      </section>

      {notifications.length === 0 ? (
        <section className="bg-surface-card border border-border-line rounded-xl p-8 text-center space-y-2">
          <span className="material-symbols-outlined text-4xl text-secondary">notifications_off</span>
          <h2 className="font-bold text-primary">{empty}</h2>
          <p className="text-xs text-text-muted">
            {language === 'LU' ? 'Amawulire amapya gajja kulabika wano nga waliwo ekikoleddwa mu kibiina.' : 'New updates will appear here after a group action.'}
          </p>
        </section>
      ) : (
        <div className="space-y-2">
          {notifications.map((notification) => (
            <button
              key={notification.id}
              type="button"
              onClick={() => {
                onMarkRead(notification.id);
                onOpen(notification);
              }}
              className={`w-full text-left p-3 rounded-xl border bg-surface-card flex gap-3 items-start active:scale-[0.99] transition ${
                notification.read ? 'border-border-line' : 'border-secondary shadow-[0px_1px_3px_rgba(0,0,0,0.08)]'
              }`}
            >
              <span className={`mt-0.5 w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${notification.read ? 'bg-surface-container text-text-muted' : 'bg-primary-container text-white'}`}>
                <span className="material-symbols-outlined text-[20px]">{iconFor(notification.kind)}</span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wide text-text-muted">{labelFor(notification.kind, language)}</span>
                  {!notification.read && <span className="w-2 h-2 rounded-full bg-secondary" aria-label={language === 'LU' ? 'Tebisomeddwa' : 'Unread'} />}
                </span>
                <span className="block font-bold text-sm text-primary mt-1">
                  {language === 'LU' ? labelFor(notification.kind, language) : notification.title}
                </span>
                <span className="block text-xs text-text-muted mt-0.5">
                  {language === 'LU' ? bodyFor(notification.kind, language) : notification.body}
                </span>
                <span className="block text-[10px] text-text-muted mt-1">
                  {new Date(notification.createdAt).toLocaleString(language === 'LU' ? 'en-GB' : 'en-GB')}
                </span>
              </span>
              {notification.actionScreen && (
                <span className="material-symbols-outlined text-text-muted text-[18px] self-center">chevron_right</span>
              )}
            </button>
          ))}
        </div>
      )}

      <button
        type="button"
        onClick={() =>         onOpen()}
        className="w-full min-h-[44px] rounded-lg border border-border-strong bg-surface-card text-primary text-xs font-bold"
      >
        {isMember
          ? language === 'LU'
             ? 'Ggulawo akatabo kange'
            : 'Open my passbook'
          : language === 'LU'
             ? 'Ggulawo ebirindirira'
            : 'Open approvals'}
      </button>
    </main>
  );
};

export const notificationActionScreen = (notification: AppNotification, isMember: boolean): ScreenId =>
  notification.actionScreen || (isMember ? 'member_home' : 'approvals');
