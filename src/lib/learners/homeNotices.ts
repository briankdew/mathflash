// Small reminders on the home screen for the beta (finishing plan, Phase 7):
// install the app on iPhone/iPad, and keep a backup. One at a time.

export type HomeNoticeId = 'install-ios' | 'backup';

export interface HomeNotice {
  id: HomeNoticeId;
  text: string;
  action?: 'backup';
}

const DAY_MS = 24 * 60 * 60 * 1000;
export const BACKUP_EVERY_DAYS = 14;
export const BACKUP_AFTER_SESSIONS = 5;

export interface NoticeContext {
  userAgent: string;
  maxTouchPoints: number;
  isStandalone: boolean;
  sessionCount: number;
  lastBackupAt: string | null;
  /** Notice id -> when it was dismissed. */
  dismissed: Record<string, string>;
  now: Date;
}

export function isAppleMobile(userAgent: string, maxTouchPoints: number) {
  return /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
}

function recentlyDismissed(context: NoticeContext, id: HomeNoticeId, days: number) {
  const at = context.dismissed[id];
  return Boolean(at) && context.now.getTime() - Date.parse(at) < days * DAY_MS;
}

export function chooseHomeNotice(context: NoticeContext): HomeNotice | null {
  if (
    isAppleMobile(context.userAgent, context.maxTouchPoints) &&
    !context.isStandalone &&
    !recentlyDismissed(context, 'install-ios', 7)
  ) {
    return {
      id: 'install-ios',
      text: 'Add mathflash to your Home Screen so Safari keeps your progress: tap the Share button, then "Add to Home Screen".',
    };
  }
  const backupAge = context.lastBackupAt
    ? context.now.getTime() - Date.parse(context.lastBackupAt)
    : Number.POSITIVE_INFINITY;
  if (
    context.sessionCount >= BACKUP_AFTER_SESSIONS &&
    backupAge >= BACKUP_EVERY_DAYS * DAY_MS &&
    !recentlyDismissed(context, 'backup', 3)
  ) {
    return {
      id: 'backup',
      text: context.lastBackupAt
        ? 'It has been a while since your last backup. Save one to keep your progress safe.'
        : 'Save a backup file to keep your progress safe if this browser clears its data.',
      action: 'backup',
    };
  }
  return null;
}
