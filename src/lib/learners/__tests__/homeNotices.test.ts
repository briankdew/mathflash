import { chooseHomeNotice, NoticeContext } from '../homeNotices';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1';
const CHROMEBOOK = 'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36';
const now = new Date('2026-12-20T12:00:00Z');
const base: NoticeContext = {
  userAgent: CHROMEBOOK,
  maxTouchPoints: 0,
  isStandalone: false,
  sessionCount: 0,
  lastBackupAt: null,
  dismissed: {},
  now,
};

describe('chooseHomeNotice', () => {
  it('asks iPhone Safari users to install, but not once installed', () => {
    expect(chooseHomeNotice({ ...base, userAgent: IPHONE })?.id).toBe('install-ios');
    expect(chooseHomeNotice({ ...base, userAgent: IPHONE, isStandalone: true })).toBeNull();
    expect(chooseHomeNotice(base)).toBeNull();
  });

  it('suggests a backup after 5 sessions and every 14 days', () => {
    expect(chooseHomeNotice({ ...base, sessionCount: 4 })).toBeNull();
    expect(chooseHomeNotice({ ...base, sessionCount: 5 })?.action).toBe('backup');
    expect(chooseHomeNotice({ ...base, sessionCount: 9, lastBackupAt: '2026-12-10T12:00:00Z' })).toBeNull();
    expect(chooseHomeNotice({ ...base, sessionCount: 9, lastBackupAt: '2026-12-01T12:00:00Z' })?.id).toBe('backup');
    expect(
      chooseHomeNotice({ ...base, sessionCount: 9, dismissed: { backup: '2026-12-19T12:00:00Z' } })
    ).toBeNull();
  });
});
