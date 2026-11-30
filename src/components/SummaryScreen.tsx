import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { PendingPlan } from '../hooks/useCoreSession';
import { recommend } from '../lib/learners/facts';
import type { Learner, SavedSession } from '../lib/learners/learnerStore';
import { sessionFeedback } from '../lib/learners/progressText';
import { getOperationTheme, learnerScreenColors as c } from '../theme/colors';

interface SummaryScreenProps {
  learner: Learner;
  session: SavedSession;
  sessions: SavedSession[];
  onChoosePlan: (plan: PendingPlan) => void;
  onHome: () => void;
  onDetails?: () => void;
}

/** End of a session: how it went, what to work on, and the next session. */
export function SummaryScreen({
  learner,
  session,
  sessions,
  onChoosePlan,
  onHome,
  onDetails,
}: SummaryScreenProps) {
  const opTheme = getOperationTheme(session.operation);
  const feedback = useMemo(
    () => sessionFeedback(session, sessions, learner.name),
    [session, sessions, learner.name]
  );
  const next = useMemo(() => recommend(sessions, session.operation), [sessions, session.operation]);
  const endedEarly = session.facts.length < session.plannedCards;

  return (
    <View style={styles.card}>
      <Text style={[styles.kind, { color: opTheme.logoMath }]}>
        {session.kind === 'assessment' ? 'skill check' : 'practice'} ·{' '}
        {session.inputMode === 'voice' ? 'voice' : 'keypad'}
      </Text>
      <Text style={[styles.headline, { color: opTheme.logoFlash }]}>{feedback.headline}</Text>
      <Text style={styles.line}>{feedback.accuracyLine}</Text>
      {feedback.speedLine ? <Text style={styles.line}>{feedback.speedLine}</Text> : null}
      {endedEarly ? (
        <Text style={styles.muted}>
          Stopped after {session.facts.length} of {session.plannedCards} cards. Your answers are saved.
        </Text>
      ) : null}

      {feedback.didWell.length > 0 ? (
        <View style={styles.block}>
          <Text style={styles.blockTitle}>did well</Text>
          {feedback.didWell.map(item => (
            <Text key={item} style={styles.item}>
              {item}
            </Text>
          ))}
        </View>
      ) : null}

      {feedback.workOn.length > 0 ? (
        <View style={styles.block}>
          <Text style={styles.blockTitle}>work on</Text>
          {feedback.workOn.map(item => (
            <Text key={item} style={styles.item}>
              {item}
            </Text>
          ))}
        </View>
      ) : null}

      {feedback.ceilingNote ? <Text style={styles.note}>{feedback.ceilingNote}</Text> : null}

      <Text style={styles.nextLabel}>next</Text>
      <Text style={styles.reason}>{next.reason}</Text>
      <Pressable
        accessibilityRole="button"
        onPress={() =>
          onChoosePlan({
            operation: session.operation,
            cards: next.cards,
            kind: next.kind === 'placement' ? 'assessment' : 'learning',
            title: next.title,
          })
        }
        style={({ pressed }) => [
          styles.button,
          { backgroundColor: pressed ? opTheme.btnPressedBg : opTheme.btnBg },
        ]}
      >
        <Text style={styles.buttonText}>{next.title}</Text>
      </Pressable>
      <View style={styles.linkRow}>
        <Pressable accessibilityRole="button" onPress={onHome} style={styles.link}>
          <Text style={[styles.linkText, { color: opTheme.logoFlash }]}>Home</Text>
        </Pressable>
        {onDetails ? (
          <Pressable accessibilityRole="button" onPress={onDetails} style={styles.link}>
            <Text style={[styles.linkText, { color: opTheme.logoFlash }]}>Details</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '92%',
    maxWidth: 420,
    alignSelf: 'center',
    backgroundColor: c.cardBg,
    borderRadius: 20,
    padding: 18,
    marginTop: 4,
    marginBottom: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 4,
  },
  kind: {
    fontFamily: 'Nunito_700Bold',
    fontSize: 14,
  },
  headline: {
    fontFamily: 'Nunito_700Bold',
    fontSize: 24,
    textAlign: 'center',
    marginVertical: 6,
  },
  line: {
    fontFamily: 'Archivo_400Regular',
    fontSize: 16,
    color: c.body,
    textAlign: 'center',
    marginBottom: 2,
  },
  muted: {
    fontFamily: 'Archivo_400Regular',
    fontSize: 13,
    color: c.muted,
    textAlign: 'center',
    marginTop: 4,
  },
  block: {
    alignSelf: 'stretch',
    marginTop: 12,
  },
  blockTitle: {
    fontFamily: 'Nunito_700Bold',
    fontSize: 15,
    color: c.muted,
    marginBottom: 2,
  },
  item: {
    fontFamily: 'Archivo_400Regular',
    fontSize: 15,
    lineHeight: 21,
    color: c.body,
  },
  note: {
    fontFamily: 'Archivo_400Regular',
    fontSize: 13,
    lineHeight: 19,
    color: c.muted,
    textAlign: 'center',
    marginTop: 12,
  },
  nextLabel: {
    fontFamily: 'Nunito_700Bold',
    fontSize: 15,
    color: c.muted,
    marginTop: 16,
  },
  reason: {
    fontFamily: 'Archivo_400Regular',
    fontSize: 14,
    lineHeight: 20,
    color: c.body,
    textAlign: 'center',
    marginVertical: 6,
  },
  button: {
    width: 215,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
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
    gap: 8,
    marginTop: 8,
  },
  link: {
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  linkText: {
    fontFamily: 'Archivo_400Regular',
    fontSize: 15,
  },
});
