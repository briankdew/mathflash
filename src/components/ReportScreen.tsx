import React, { useEffect, useMemo } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SPEED_BANDS } from '../lib/learners/facts';
import type { Learner, SavedSession } from '../lib/learners/learnerStore';
import { buildReport, reportDate } from '../lib/learners/report';
import { getOperationTheme, learnerScreenColors as c } from '../theme/colors';
import { FactMap, FactMapLegend } from './FactMap';

const OPERATION_NAMES = {
  addsub: 'addition & subtraction',
  multdiv: 'multiplication & division',
} as const;

// On the web, printing should show the whole report and none of the buttons.
// The app's scroll area and fixed height are lifted while printing.
const PRINT_CSS = `
@media print {
  html, body, #root, #root * { overflow: visible !important; max-height: none !important; }
  [data-noprint="true"] { display: none !important; }
  body, [data-appbg="true"] { background: #ffffff !important; border: none !important; }
  * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
  [data-printcard="true"] { break-inside: avoid; box-shadow: none !important; }
}`;

function usePrintStyles() {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return undefined;
    const style = document.createElement('style');
    style.textContent = PRINT_CSS;
    document.head.appendChild(style);
    return () => style.remove();
  }, []);
}

// react-native-web turns `dataSet` into data-* attributes.
const noPrint = { dataSet: { noprint: 'true' } } as object;
const printCard = { dataSet: { printcard: 'true' } } as object;

function bandsLine(operation: 'addsub' | 'multdiv') {
  return SPEED_BANDS.slice(0, -1)
    .map(band => `${band.label} ≤ ${(Math.floor((band.maxMs[operation] + 1) / 100) / 10).toFixed(1)} s`)
    .join(' · ');
}

interface ReportScreenProps {
  learner: Learner;
  sessions: SavedSession[];
  onBack: () => void;
}

export function ReportScreen({ learner, sessions, onBack }: ReportScreenProps) {
  usePrintStyles();
  const report = useMemo(() => buildReport(sessions), [sessions]);
  const canPrint = Platform.OS === 'web' && typeof globalThis.print === 'function';

  return (
    <View style={styles.screen}>
      <View style={styles.buttons} {...noPrint}>
        {canPrint ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => globalThis.print()}
            style={({ pressed }) => [
              styles.button,
              { backgroundColor: pressed ? c.primaryPressedBg : c.primaryBg },
            ]}
          >
            <Text style={styles.buttonText}>Print or Save as PDF</Text>
          </Pressable>
        ) : null}
        <Pressable accessibilityRole="button" onPress={onBack} style={styles.link}>
          <Text style={styles.linkText}>Back</Text>
        </Pressable>
      </View>

      <Text style={styles.title}>mathflash progress report</Text>
      <Text style={styles.name}>{learner.name}</Text>
      <Text style={styles.meta}>{reportDate()}</Text>

      {report.length === 0 ? (
        <Text style={styles.body}>No practice saved yet. The report fills in after the first session.</Text>
      ) : null}

      {report.map(section => {
        const opTheme = getOperationTheme(section.operation);
        return (
          <View key={section.operation} style={styles.section}>
            <Text style={[styles.opTitle, { color: opTheme.logoFlash }]}>
              {OPERATION_NAMES[section.operation]}
            </Text>
            <Text style={styles.meta}>
              Last 30 days: {section.sessionsLast30}{' '}
              {section.sessionsLast30 === 1 ? 'session' : 'sessions'}, {section.cardsLast30} cards
            </Text>
            {section.modes.map(mode => (
              <View key={mode.inputMode} style={styles.card} {...printCard}>
                <Text style={styles.modeTitle}>
                  {mode.inputMode === 'voice' ? 'Voice answers' : 'Keypad answers'}
                </Text>
                <FactMap
                  operation={section.operation}
                  stats={mode.stats}
                  cellSize={22}
                  interactive={false}
                />
                <FactMapLegend operation={section.operation} />
                <Text style={styles.body}>
                  {mode.mastered} of 45 facts Proficient or faster. {mode.practiced} of 45 practiced.
                </Text>
                {mode.firstCheck ? (
                  <Text style={styles.body}>
                    First skill check ({mode.firstCheck.date}): typical {mode.firstCheck.typical},{' '}
                    {mode.firstCheck.rightFirstTime} right the first time.
                  </Text>
                ) : null}
                {mode.latestCheck ? (
                  <Text style={styles.body}>
                    Latest skill check ({mode.latestCheck.date}): typical {mode.latestCheck.typical},{' '}
                    {mode.latestCheck.rightFirstTime} right the first time.
                  </Text>
                ) : null}
                {mode.change ? <Text style={styles.strong}>{mode.change}.</Text> : null}
                {mode.strengths.length > 0 ? (
                  <Text style={styles.body}>
                    <Text style={styles.strong}>Strengths: </Text>
                    {mode.strengths.join(', ')}
                  </Text>
                ) : null}
                {mode.workOn.length > 0 ? (
                  <Text style={styles.body}>
                    <Text style={styles.strong}>Work on: </Text>
                    {mode.workOn.join(', ')}
                  </Text>
                ) : null}
              </View>
            ))}
            <Text style={styles.small}>Speed bands: {bandsLine(section.operation)}</Text>
          </View>
        );
      })}

      <Text style={styles.small}>
        Times are the median of the learner&apos;s recent answers to each fact, measured from the
        moment the card appears to the start of the answer. Keypad and voice are shown apart because
        they are not directly comparable. Results are stored only on this device.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
  buttons: {
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 8,
  },
  button: {
    width: 240,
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
    fontSize: 18,
    fontFamily: 'Archivo_400Regular',
  },
  link: {
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  linkText: {
    fontFamily: 'Archivo_400Regular',
    fontSize: 15,
    color: c.link,
  },
  title: {
    fontFamily: 'Nunito_700Bold',
    fontSize: 22,
    color: c.title,
    textAlign: 'center',
  },
  name: {
    fontFamily: 'Nunito_700Bold',
    fontSize: 28,
    color: c.body,
    textAlign: 'center',
    marginTop: 2,
  },
  meta: {
    fontFamily: 'Archivo_400Regular',
    fontSize: 13,
    color: c.muted,
    textAlign: 'center',
    marginBottom: 8,
  },
  section: {
    marginTop: 14,
  },
  opTitle: {
    fontFamily: 'Nunito_700Bold',
    fontSize: 20,
    textAlign: 'center',
  },
  card: {
    backgroundColor: c.cardBg,
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  modeTitle: {
    fontFamily: 'Nunito_700Bold',
    fontSize: 15,
    color: c.muted,
    textAlign: 'center',
    marginBottom: 6,
  },
  body: {
    fontFamily: 'Archivo_400Regular',
    fontSize: 14,
    lineHeight: 20,
    color: c.body,
    marginTop: 6,
  },
  strong: {
    fontFamily: 'Nunito_700Bold',
    fontSize: 14,
    color: c.body,
    marginTop: 6,
  },
  small: {
    fontFamily: 'Archivo_400Regular',
    fontSize: 12,
    lineHeight: 17,
    color: c.muted,
    marginTop: 8,
    textAlign: 'center',
  },
});
