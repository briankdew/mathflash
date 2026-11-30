import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { PendingPlan } from '../hooks/useCoreSession';
import {
  assessmentPlan,
  factStats,
  hasAssessment,
  InputMode,
  recommend,
  summarize,
} from '../lib/learners/facts';
import type { Learner, SavedSession } from '../lib/learners/learnerStore';
import { chooseNudge } from '../lib/learners/coach';
import { chooseHomeNotice } from '../lib/learners/homeNotices';
import { canUseBackupFiles, downloadBackup } from '../lib/learners/backupFiles';
import type { LearnersApi } from '../hooks/useLearners';
import type { OperationMode } from '../lib/types';
import { getOperationTheme, learnerScreenColors as c, theme } from '../theme/colors';
import { FactMap, FactMapLegend } from './FactMap';
import { LogoWithTagline } from './icons/LogoWithTagline';
import { LearnerBadge } from './LearnerScreen';

const OPERATIONS: { id: OperationMode; name: string }[] = [
  { id: 'addsub', name: 'addition & subtraction' },
  { id: 'multdiv', name: 'multiplication & division' },
];

interface HomeScreenProps {
  learner: Learner;
  sessions: SavedSession[];
  onSwitchLearner: () => void;
  onChoosePlan: (plan: PendingPlan) => void;
  onCustomPractice: (operation: OperationMode) => void;
  dismissedNudges: Record<string, string>;
  onDismissNudge: (nudgeId: string) => void;
  learnersApi: Pick<LearnersApi, 'lastBackupAt' | 'dismissedNotices' | 'dismissNotice' | 'makeBackup'>;
  onOpenReport: () => void;
  onOpenWhy: () => void;
}

function Button({
  label,
  onPress,
  color,
  pressedColor,
}: {
  label: string;
  onPress: () => void;
  color: string;
  pressedColor: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.button, { backgroundColor: pressed ? pressedColor : color }]}
    >
      <Text style={styles.buttonText}>{label}</Text>
    </Pressable>
  );
}

function Link({ label, onPress, color }: { label: string; onPress: () => void; color: string }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.link}>
      <Text style={[styles.linkText, { color }]}>{label}</Text>
    </Pressable>
  );
}

function OperationCard({
  operation,
  name,
  sessions,
  mapMode,
  onChoosePlan,
  onCustomPractice,
}: {
  operation: OperationMode;
  name: string;
  sessions: SavedSession[];
  mapMode: InputMode;
  onChoosePlan: (plan: PendingPlan) => void;
  onCustomPractice: (operation: OperationMode) => void;
}) {
  const opTheme = getOperationTheme(operation);
  const stats = useMemo(
    () => factStats(sessions, { operation, inputMode: mapMode }),
    [sessions, operation, mapMode]
  );
  const summary = summarize(stats);
  const recommendation = useMemo(() => recommend(sessions, operation), [sessions, operation]);
  const placed = hasAssessment(sessions, operation);

  return (
    <View style={styles.card}>
      <Text style={[styles.cardTitle, { color: opTheme.logoFlash }]}>{name}</Text>
      <FactMap operation={operation} stats={stats} />
      <FactMapLegend operation={operation} />
      <Text style={styles.summary}>
        {summary.practiced === 0
          ? `No ${mapMode} results yet.`
          : `${summary.mastered} of ${summary.total} facts Proficient or faster (${mapMode})`}
      </Text>
      <Text style={styles.recommendLabel}>recommended</Text>
      <Text style={styles.reason}>{recommendation.reason}</Text>
      <Button
        label={recommendation.title}
        color={opTheme.btnBg}
        pressedColor={opTheme.btnPressedBg}
        onPress={() =>
          onChoosePlan({
            operation,
            cards: recommendation.cards,
            kind: recommendation.kind === 'placement' ? 'assessment' : 'learning',
            title: recommendation.title,
          })
        }
      />
      <View style={styles.linkRow}>
        {placed ? (
          <Link
            label="Skill Check"
            color={opTheme.logoFlash}
            onPress={() =>
              onChoosePlan({
                operation,
                cards: assessmentPlan(),
                kind: 'assessment',
                title: 'Skill Check',
              })
            }
          />
        ) : null}
        <Link
          label="Custom Practice"
          color={opTheme.logoFlash}
          onPress={() => onCustomPractice(operation)}
        />
      </View>
    </View>
  );
}

export function HomeScreen({
  learner,
  sessions,
  onSwitchLearner,
  onChoosePlan,
  onCustomPractice,
  dismissedNudges,
  onDismissNudge,
  learnersApi,
  onOpenReport,
  onOpenWhy,
}: HomeScreenProps) {
  const nudge = useMemo(
    () => chooseNudge(sessions, learner.name, dismissedNudges),
    [sessions, learner.name, dismissedNudges]
  );
  const notice = useMemo(() => {
    const nav = globalThis.navigator;
    const standalone =
      (nav as { standalone?: boolean } | undefined)?.standalone === true ||
      globalThis.matchMedia?.('(display-mode: standalone)').matches === true;
    return chooseHomeNotice({
      userAgent: nav?.userAgent ?? '',
      maxTouchPoints: nav?.maxTouchPoints ?? 0,
      isStandalone: standalone,
      sessionCount: sessions.length,
      lastBackupAt: learnersApi.lastBackupAt,
      dismissed: learnersApi.dismissedNotices,
      now: new Date(),
    });
  }, [sessions.length, learnersApi.lastBackupAt, learnersApi.dismissedNotices]);

  const lastMode: InputMode = useMemo(() => {
    const last = [...sessions].sort((x, y) => x.startedAt.localeCompare(y.startedAt)).pop();
    return last?.inputMode ?? 'keypad';
  }, [sessions]);
  const [mapMode, setMapMode] = useState<InputMode | null>(null);
  const shownMode = mapMode ?? lastMode;
  const logoTheme = getOperationTheme('addsub');

  return (
    <View style={styles.screen}>
      <View style={styles.top}>
        <LogoWithTagline
          colors={{
            logoMath: logoTheme.logoMath,
            logoFlash: logoTheme.logoFlash,
            tagline: logoTheme.tagline,
          }}
        />
      </View>

      <View style={styles.helloRow}>
        <LearnerBadge learner={learner} size={32} />
        <Text style={styles.hello}>hi, {learner.name}!</Text>
      </View>
      <Link label="Not you? Switch Learner" color={c.link} onPress={onSwitchLearner} />

      {notice && (notice.action !== 'backup' || canUseBackupFiles()) ? (
        <View style={styles.coach}>
          <Text style={styles.coachText}>{notice.text}</Text>
          <View style={styles.linkRow}>
            {notice.action === 'backup' ? (
              <Link
                label="Save Backup File"
                color={c.link}
                onPress={async () => downloadBackup(await learnersApi.makeBackup())}
              />
            ) : null}
            <Link label="Not Now" color={c.muted} onPress={() => learnersApi.dismissNotice(notice.id)} />
          </View>
        </View>
      ) : null}

      {nudge ? (
        <View style={styles.coach}>
          <Text style={styles.coachLabel}>coach</Text>
          <Text style={styles.coachText}>{nudge.text}</Text>
          <View style={styles.linkRow}>
            <Link
              label="Take Skill Check"
              color={getOperationTheme(nudge.operation).logoFlash}
              onPress={() =>
                onChoosePlan({
                  operation: nudge.operation,
                  cards: assessmentPlan(),
                  kind: 'assessment',
                  title: 'Skill Check',
                })
              }
            />
            <Link label="Not Now" color={c.muted} onPress={() => onDismissNudge(nudge.id)} />
          </View>
        </View>
      ) : null}

      <View style={styles.modeRow}>
        <Text style={styles.modeLabel}>Show results for</Text>
        {(['keypad', 'voice'] as InputMode[]).map(mode => (
          <Pressable
            key={mode}
            accessibilityRole="radio"
            accessibilityState={{ selected: shownMode === mode }}
            onPress={() => setMapMode(mode)}
            style={[styles.modeChip, shownMode === mode && styles.modeChipOn]}
          >
            <Text style={[styles.modeChipText, shownMode === mode && styles.modeChipTextOn]}>
              {mode === 'keypad' ? 'Keypad' : 'Voice'}
            </Text>
          </Pressable>
        ))}
      </View>

      {OPERATIONS.map(({ id, name }) => (
        <OperationCard
          key={id}
          operation={id}
          name={name}
          sessions={sessions}
          mapMode={shownMode}
          onChoosePlan={onChoosePlan}
          onCustomPractice={onCustomPractice}
        />
      ))}

      <View style={styles.linkRow}>
        <Link label="Progress Report" color={c.link} onPress={onOpenReport} />
        <Link label="Why This Works" color={c.link} onPress={onOpenWhy} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
  top: {
    alignItems: 'center',
    marginBottom: 4,
  },
  helloRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  hello: {
    fontFamily: 'Nunito_700Bold',
    fontSize: 26,
    color: c.title,
    textAlign: 'center',
  },
  coach: {
    backgroundColor: c.cardBg,
    borderRadius: 16,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 12,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  coachLabel: {
    fontFamily: 'Nunito_700Bold',
    fontSize: 14,
    color: c.muted,
  },
  coachText: {
    fontFamily: 'Archivo_400Regular',
    fontSize: 15,
    lineHeight: 21,
    color: c.body,
    textAlign: 'center',
    marginTop: 2,
  },
  modeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 12,
  },
  modeLabel: {
    fontFamily: 'Archivo_400Regular',
    fontSize: 13,
    color: theme.textMuted,
  },
  modeChip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: c.cardBg,
  },
  modeChipOn: {
    backgroundColor: c.primaryBg,
  },
  modeChipText: {
    fontFamily: 'Archivo_400Regular',
    fontSize: 13,
    color: c.body,
  },
  modeChipTextOn: {
    color: c.primaryText,
  },
  card: {
    backgroundColor: c.cardBg,
    borderRadius: 20,
    paddingVertical: 14,
    paddingHorizontal: 12,
    marginBottom: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 4,
  },
  cardTitle: {
    fontFamily: 'Nunito_700Bold',
    fontSize: 20,
    marginBottom: 8,
  },
  summary: {
    fontFamily: 'Archivo_400Regular',
    fontSize: 14,
    color: c.body,
    marginTop: 8,
    textAlign: 'center',
  },
  recommendLabel: {
    fontFamily: 'Nunito_700Bold',
    fontSize: 14,
    color: c.muted,
    marginTop: 12,
  },
  reason: {
    fontFamily: 'Archivo_400Regular',
    fontSize: 14,
    lineHeight: 20,
    color: c.body,
    textAlign: 'center',
    marginTop: 2,
    marginBottom: 10,
    paddingHorizontal: 8,
  },
  button: {
    width: 215,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.5,
    shadowRadius: 6,
    elevation: 6,
  },
  buttonText: {
    color: c.primaryText,
    fontSize: 19,
    fontFamily: 'Archivo_400Regular',
  },
  linkRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginTop: 6,
  },
  link: {
    alignSelf: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  linkText: {
    fontFamily: 'Archivo_400Regular',
    fontSize: 15,
  },
});
