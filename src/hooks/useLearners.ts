import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  addLearner as storeAddLearner,
  appendSession,
  BackupFile,
  buildBackup,
  dismissNudge as storeDismissNudge,
  dismissNotice as storeDismissNotice,
  loadDismissedNotices,
  loadDismissedNudges,
  getActiveLearnerId,
  getLastBackupAt,
  KeyValueStore,
  Learner,
  LearnerColor,
  loadLearners,
  loadSessions,
  markBackedUp,
  removeLearner as storeRemoveLearner,
  restoreBackup as storeRestoreBackup,
  SavedSession,
  setActiveLearnerId,
  toSavedSession,
} from '../lib/learners/learnerStore';
import type { FinishedSession } from '../lib/timing/coreSession';

const kv: KeyValueStore = AsyncStorage;

export interface LearnersApi {
  isLoaded: boolean;
  learners: Learner[];
  active: Learner | null;
  sessions: SavedSession[];
  lastBackupAt: string | null;
  dismissedNudges: Record<string, string>;
  dismissNudge: (nudgeId: string) => Promise<void>;
  dismissedNotices: Record<string, string>;
  dismissNotice: (id: string) => Promise<void>;
  addLearner: (input: { name: string; color: LearnerColor }) => Promise<void>;
  selectLearner: (learnerId: string | null) => Promise<void>;
  removeLearner: (learnerId: string) => Promise<void>;
  saveFinished: (finished: FinishedSession) => Promise<SavedSession | null>;
  makeBackup: () => Promise<BackupFile>;
  restoreBackup: (backup: BackupFile) => Promise<{ learnersAdded: number; sessionsAdded: number }>;
}

export function useLearners(): LearnersApi {
  const [isLoaded, setIsLoaded] = useState(false);
  const [learners, setLearners] = useState<Learner[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [sessions, setSessions] = useState<SavedSession[]>([]);
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(null);
  const [dismissedNudges, setDismissedNudges] = useState<Record<string, string>>({});
  const [dismissedNotices, setDismissedNotices] = useState<Record<string, string>>({});

  const refresh = useCallback(async () => {
    const [nextLearners, nextActive, nextBackup, nextNotices] = await Promise.all([
      loadLearners(kv),
      getActiveLearnerId(kv),
      getLastBackupAt(kv),
      loadDismissedNotices(kv),
    ]);
    setDismissedNotices(nextNotices);
    const validActive = nextLearners.some(learner => learner.id === nextActive)
      ? nextActive
      : null;
    setLearners(nextLearners);
    setActiveId(validActive);
    setLastBackupAt(nextBackup);
    setSessions(validActive ? await loadSessions(kv, validActive) : []);
    setDismissedNudges(validActive ? await loadDismissedNudges(kv, validActive) : {});
    setIsLoaded(true);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const active = useMemo(
    () => learners.find(learner => learner.id === activeId) ?? null,
    [learners, activeId]
  );

  const selectLearner = useCallback(
    async (learnerId: string | null) => {
      await setActiveLearnerId(kv, learnerId);
      await refresh();
    },
    [refresh]
  );

  const addLearner = useCallback(
    async (input: { name: string; color: LearnerColor }) => {
      const learner = await storeAddLearner(kv, input);
      await setActiveLearnerId(kv, learner.id);
      await refresh();
    },
    [refresh]
  );

  const removeLearner = useCallback(
    async (learnerId: string) => {
      await storeRemoveLearner(kv, learnerId);
      await refresh();
    },
    [refresh]
  );

  const saveFinished = useCallback(
    async (finished: FinishedSession): Promise<SavedSession | null> => {
      if (!activeId) return null;
      const saved = toSavedSession(finished.scored, {
        id: finished.sessionId,
        learnerId: activeId,
        startedAt: finished.startedAt,
        endedAt: finished.endedAt,
        operation: finished.options.operation,
        kind: finished.kind,
        plannedCards: finished.plannedCards,
      });
      if (!saved) return null;
      await appendSession(kv, saved);
      setSessions(await loadSessions(kv, activeId));
      return saved;
    },
    [activeId]
  );

  const dismissNudge = useCallback(
    async (nudgeId: string) => {
      if (!activeId) return;
      await storeDismissNudge(kv, activeId, nudgeId);
      setDismissedNudges(await loadDismissedNudges(kv, activeId));
    },
    [activeId]
  );

  const dismissNotice = useCallback(async (id: string) => {
    await storeDismissNotice(kv, id);
    setDismissedNotices(await loadDismissedNotices(kv));
  }, []);

  const makeBackup = useCallback(async () => {
    const backup = await buildBackup(kv);
    await markBackedUp(kv);
    setLastBackupAt(await getLastBackupAt(kv));
    return backup;
  }, []);

  const restoreBackup = useCallback(
    async (backup: BackupFile) => {
      const result = await storeRestoreBackup(kv, backup);
      await refresh();
      return result;
    },
    [refresh]
  );

  return {
    isLoaded,
    learners,
    active,
    sessions,
    lastBackupAt,
    dismissedNudges,
    dismissNudge,
    dismissedNotices,
    dismissNotice,
    addLearner,
    selectLearner,
    removeLearner,
    saveFinished,
    makeBackup,
    restoreBackup,
  };
}
