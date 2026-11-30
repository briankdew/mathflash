// Saving and opening backup files. Web only for the beta; the native app will
// use the share sheet later.

import { Platform } from 'react-native';
import type { BackupFile } from './learnerStore';

export const canUseBackupFiles = () =>
  Platform.OS === 'web' && typeof globalThis.document !== 'undefined';

export function backupFileName(now: Date = new Date()) {
  const day = now.toISOString().slice(0, 10);
  return `mathflash-backup-${day}.json`;
}

export function downloadBackup(backup: BackupFile) {
  const blob = new Blob([JSON.stringify(backup, null, 1)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = backupFileName();
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Opens the file picker; resolves with the file's text, or null if none chosen. */
export function pickBackupText(): Promise<string | null> {
  return new Promise(resolve => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) {
        resolve(null);
        return;
      }
      file.text().then(resolve, () => resolve(null));
    };
    input.click();
  });
}
