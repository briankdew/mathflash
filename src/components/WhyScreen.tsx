import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { learnerScreenColors as c } from '../theme/colors';

const POINTS: { title: string; text: string }[] = [
  {
    title: 'Facts come in families',
    text: '3, 4 and 7 belong together: 3 + 4 = 7, 4 + 3 = 7, 7 − 3 = 4 and 7 − 4 = 3. Each card shows the whole family with one number missing, so you learn all four facts at once and see how they connect.',
  },
  {
    title: 'Recall, not counting',
    text: 'The goal is to know the missing number the moment you see the card, the way you know your own name. No counting on fingers, no working it out. That is why speed matters as much as being right.',
  },
  {
    title: 'Why speed matters',
    text: 'When basic facts are automatic, your mind is free for the real problem in front of you: fractions, algebra, word problems. Every fact you have to stop and figure out takes attention away from the bigger idea.',
  },
  {
    title: 'Short and often',
    text: 'A few minutes most days works better than one long session. The app brings back the facts you miss and the slow ones more often, and reviews the ones you know from time to time so they stay sharp.',
  },
  {
    title: 'Beat your own best',
    text: 'You are only ever compared with yourself. Skill checks use the same cards every time, so you can see real progress, kept separate for keypad and voice.',
  },
];

export function WhyScreen({ onBack }: { onBack: () => void }) {
  return (
    <View style={styles.screen}>
      <Text style={styles.title}>why this works</Text>
      {POINTS.map(point => (
        <View key={point.title} style={styles.card}>
          <Text style={styles.cardTitle}>{point.title}</Text>
          <Text style={styles.body}>{point.text}</Text>
        </View>
      ))}
      <Pressable
        accessibilityRole="button"
        onPress={onBack}
        style={({ pressed }) => [
          styles.button,
          { backgroundColor: pressed ? c.primaryPressedBg : c.primaryBg },
        ]}
      >
        <Text style={styles.buttonText}>Back</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 32,
  },
  title: {
    fontFamily: 'Nunito_700Bold',
    fontSize: 26,
    color: c.title,
    textAlign: 'center',
    marginBottom: 10,
  },
  card: {
    backgroundColor: c.cardBg,
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  cardTitle: {
    fontFamily: 'Nunito_700Bold',
    fontSize: 17,
    color: c.title,
    marginBottom: 4,
  },
  body: {
    fontFamily: 'Archivo_400Regular',
    fontSize: 15,
    lineHeight: 21,
    color: c.body,
  },
  button: {
    alignSelf: 'center',
    width: 215,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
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
});
