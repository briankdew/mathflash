import React from 'react';
import { Pressable, View, StyleSheet } from 'react-native';
import type { Learner } from '../lib/learners/learnerStore';
import { OperationMode } from '../lib/types';
import { getOperationTheme } from '../theme/colors';
import { LogoWithTagline } from './icons/LogoWithTagline';
import { LearnerBadge } from './LearnerScreen';

interface HeaderProps {
  operation: OperationMode;
  learner?: Learner | null;
  /** Opens "who's practicing?"; left out while a session is running. */
  onPressLearner?: () => void;
}

export function Header({ operation, learner, onPressLearner }: HeaderProps) {
  const currentTheme = getOperationTheme(operation);
  const logoColors = {
    logoMath: currentTheme.logoMath,
    logoFlash: currentTheme.logoFlash,
    tagline: currentTheme.tagline,
  };

  return (
    <View style={styles.headerContainer}>
      <View style={styles.headerContent}>
        <LogoWithTagline colors={logoColors} />
      </View>
      {learner ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${learner.name}. Switch learner`}
          disabled={!onPressLearner}
          onPress={onPressLearner}
          style={[styles.learnerButton, !onPressLearner && styles.learnerButtonIdle]}
        >
          <LearnerBadge learner={learner} size={30} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  headerContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    marginBottom: 5,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    paddingHorizontal: 20,
  },
  learnerButton: {
    position: 'absolute',
    top: 4,
    left: 8,
    padding: 4,
  },
  learnerButtonIdle: {
    opacity: 0.5,
  },
});
