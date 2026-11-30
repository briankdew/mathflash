import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { bandRank, FactStat, familyKey, SPEED_BANDS } from '../lib/learners/facts';
import { formatSeconds } from '../lib/learners/progressText';
import type { OperationMode } from '../lib/types';
import { getFactMapColors, theme } from '../theme/colors';

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

interface FactMapProps {
  operation: OperationMode;
  stats: Map<string, FactStat>;
  cellSize?: number;
  /** Off for printing: no tapping, no hint line. */
  interactive?: boolean;
}

export function describeFact(stat: FactStat, operation: OperationMode) {
  const sign = operation === 'addsub' ? '+' : '×';
  const value = operation === 'addsub' ? stat.a + stat.b : stat.a * stat.b;
  const name = `${stat.a} ${sign} ${stat.b} = ${value}`;
  if (stat.seen === 0) return `${name}: not practiced yet`;
  if (!stat.band || stat.medianMs === null) return `${name}: missed recently, keep practicing`;
  const missed = stat.shaky ? ', missed recently' : '';
  return `${name}: ${formatSeconds(stat.medianMs)}, ${stat.band.label}${missed}`;
}

/**
 * 9 x 9 grid of fact families, colored by speed band. Both orders of a family
 * (3 and 4, 4 and 3) show the same cell color. Tap a cell to read it.
 */
export function FactMap({ operation, stats, cellSize = 24, interactive = true }: FactMapProps) {
  const colors = getFactMapColors(operation);
  const [selected, setSelected] = useState<string | null>(null);
  const selectedStat = selected ? stats.get(selected) : undefined;
  const sign = operation === 'addsub' ? '+' : '×';

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Text style={[styles.header, { width: cellSize, color: colors.header }]}>{sign}</Text>
        {DIGITS.map(digit => (
          <Text key={digit} style={[styles.header, { width: cellSize, color: colors.header }]}>
            {digit}
          </Text>
        ))}
      </View>
      {DIGITS.map(row => (
        <View key={row} style={styles.row}>
          <Text style={[styles.header, { width: cellSize, color: colors.header }]}>{row}</Text>
          {DIGITS.map(col => {
            const key = familyKey(row, col);
            const stat = stats.get(key);
            const fill =
              stat?.band ? colors.bands[bandRank(stat.band.id)] : colors.notYet;
            return (
              <Pressable
                key={col}
                accessibilityRole="button"
                accessibilityLabel={stat ? describeFact(stat, operation) : key}
                disabled={!interactive}
                onPress={() => setSelected(selected === key ? null : key)}
                style={[
                  styles.cell,
                  {
                    width: cellSize - 2,
                    height: cellSize - 2,
                    backgroundColor: fill,
                    borderRadius: cellSize / 5,
                  },
                  selected === key && { borderWidth: 2, borderColor: colors.selectedRing },
                ]}
              >
                {stat?.shaky ? (
                  <View style={[styles.dot, { backgroundColor: colors.shakyDot }]} />
                ) : null}
              </Pressable>
            );
          })}
        </View>
      ))}
      {interactive ? (
        <Text style={styles.detail} numberOfLines={2}>
          {selectedStat ? describeFact(selectedStat, operation) : 'Tap a square to see that fact.'}
        </Text>
      ) : null}
    </View>
  );
}

export function FactMapLegend({ operation }: { operation: OperationMode }) {
  const colors = getFactMapColors(operation);
  return (
    <View style={styles.legend}>
      {SPEED_BANDS.map((band, index) => (
        <View key={band.id} style={styles.legendItem}>
          <View style={[styles.legendSwatch, { backgroundColor: colors.bands[index] }]} />
          <Text style={styles.legendText}>{band.label}</Text>
        </View>
      ))}
      <View style={styles.legendItem}>
        <View style={[styles.legendSwatch, { backgroundColor: colors.notYet }]} />
        <Text style={styles.legendText}>Not yet</Text>
      </View>
      <View style={styles.legendItem}>
        <View style={[styles.legendSwatch, styles.legendDotSwatch]}>
          <View style={[styles.dot, { backgroundColor: colors.shakyDot }]} />
        </View>
        <Text style={styles.legendText}>Missed recently</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  header: {
    textAlign: 'center',
    fontFamily: 'Archivo_400Regular',
    fontSize: 12,
  },
  cell: {
    margin: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  detail: {
    marginTop: 6,
    minHeight: 18,
    fontFamily: 'Archivo_400Regular',
    fontSize: 13,
    color: theme.textMuted,
    textAlign: 'center',
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
    marginTop: 4,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legendSwatch: {
    width: 14,
    height: 14,
    borderRadius: 3,
  },
  legendDotSwatch: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  legendText: {
    fontFamily: 'Archivo_400Regular',
    fontSize: 12,
    color: theme.textMuted,
  },
});
