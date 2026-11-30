import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { LearnersApi } from '../hooks/useLearners';
import {
  canUseBackupFiles,
  downloadBackup,
  pickBackupText,
} from '../lib/learners/backupFiles';
import {
  cleanName,
  Learner,
  LEARNER_COLORS,
  LearnerColor,
  MAX_NAME_LENGTH,
  parseBackup,
} from '../lib/learners/learnerStore';
import { getOperationTheme, learnerColors, learnerScreenColors as c } from '../theme/colors';
import { LogoWithTagline } from './icons/LogoWithTagline';

type Mode = 'pick' | 'add' | 'manage' | 'backup';

interface LearnerScreenProps {
  learnersApi: LearnersApi;
  /** Shown when a learner is already chosen, to go back without changing. */
  onClose?: () => void;
}

const logoTheme = getOperationTheme('addsub');

export function LearnerBadge({ learner, size = 44 }: { learner: Learner; size?: number }) {
  return (
    <View
      style={[
        styles.badge,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: learnerColors[learner.color],
        },
      ]}
    >
      <Text style={[styles.badgeText, { fontSize: size * 0.48 }]}>
        {learner.name.slice(0, 1).toUpperCase()}
      </Text>
    </View>
  );
}

function PrimaryButton({
  label,
  onPress,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.primaryBtn,
        {
          backgroundColor: disabled
            ? c.disabledBg
            : pressed
              ? c.primaryPressedBg
              : c.primaryBg,
        },
      ]}
    >
      <Text style={styles.primaryBtnText}>{label}</Text>
    </Pressable>
  );
}

function LinkButton({ label, onPress, color = c.link }: { label: string; onPress: () => void; color?: string }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.linkBtn}>
      <Text style={[styles.linkText, { color }]}>{label}</Text>
    </Pressable>
  );
}

function formatDay(iso: string | null) {
  if (!iso) return 'never';
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? 'never'
    : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function AddLearner({
  isFirst,
  onSave,
  onCancel,
}: {
  isFirst: boolean;
  onSave: (input: { name: string; color: LearnerColor }) => void;
  onCancel?: () => void;
}) {
  const [name, setName] = useState('');
  const [color, setColor] = useState<LearnerColor>('blue');
  const [agreed, setAgreed] = useState(false);
  const canSave = cleanName(name) !== '' && agreed;

  return (
    <View style={styles.section}>
      <Text style={styles.title}>{isFirst ? 'welcome!' : 'add a learner'}</Text>
      <Text style={styles.body}>
        {isFirst
          ? "Let's set up the first learner on this device."
          : 'Each learner keeps their own progress.'}
      </Text>

      <Text style={styles.label}>First name or nickname</Text>
      <TextInput
        value={name}
        onChangeText={setName}
        maxLength={MAX_NAME_LENGTH}
        autoCapitalize="words"
        autoCorrect={false}
        placeholder="e.g. Sam"
        placeholderTextColor={c.muted}
        style={styles.input}
        accessibilityLabel="First name or nickname"
      />

      <Text style={styles.label}>Color</Text>
      <View style={styles.colorRow}>
        {LEARNER_COLORS.map(option => (
          <Pressable
            key={option}
            accessibilityRole="radio"
            accessibilityState={{ selected: option === color }}
            accessibilityLabel={option}
            onPress={() => setColor(option)}
            style={[
              styles.colorDot,
              { backgroundColor: learnerColors[option] },
              option === color && styles.colorDotSelected,
            ]}
          />
        ))}
      </View>

      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: agreed }}
        onPress={() => setAgreed(value => !value)}
        style={styles.consentRow}
      >
        <View style={[styles.checkbox, agreed && styles.checkboxOn]}>
          {agreed ? <Text style={styles.checkMark}>✓</Text> : null}
        </View>
        <Text style={styles.consentText}>
          I am this learner&apos;s parent, guardian or teacher. I accept that mathflash saves
          their name and practice results on this device only; mathflash sends them nowhere.
          Spoken answers go through the browser&apos;s own speech recognition (Google in Chrome,
          Apple in Safari).
        </Text>
      </Pressable>

      <PrimaryButton
        label="Save"
        disabled={!canSave}
        onPress={() => onSave({ name, color })}
      />
      {onCancel ? <LinkButton label="Cancel" onPress={onCancel} /> : null}
    </View>
  );
}

function ManageLearners({
  learners,
  onRemove,
  onDone,
}: {
  learners: Learner[];
  onRemove: (learnerId: string) => void;
  onDone: () => void;
}) {
  const [confirmId, setConfirmId] = useState<string | null>(null);

  return (
    <View style={styles.section}>
      <Text style={styles.title}>manage learners</Text>
      {learners.map(learner => (
        <View key={learner.id} style={styles.card}>
          <View style={styles.cardRow}>
            <LearnerBadge learner={learner} size={36} />
            <Text style={styles.cardName}>{learner.name}</Text>
            {confirmId === learner.id ? null : (
              <LinkButton label="Remove" color={c.danger} onPress={() => setConfirmId(learner.id)} />
            )}
          </View>
          {confirmId === learner.id ? (
            <View style={styles.confirmBox}>
              <Text style={styles.body}>
                Remove {learner.name} and all of their results from this device? This cannot be undone.
              </Text>
              <View style={styles.confirmRow}>
                <LinkButton label="Keep" onPress={() => setConfirmId(null)} />
                <LinkButton
                  label="Remove"
                  color={c.danger}
                  onPress={() => {
                    setConfirmId(null);
                    onRemove(learner.id);
                  }}
                />
              </View>
            </View>
          ) : null}
        </View>
      ))}
      <PrimaryButton label="Done" onPress={onDone} />
    </View>
  );
}

function BackupPanel({ learnersApi, onDone }: { learnersApi: LearnersApi; onDone: () => void }) {
  const [message, setMessage] = useState('');
  const available = canUseBackupFiles();

  const save = async () => {
    const backup = await learnersApi.makeBackup();
    downloadBackup(backup);
    setMessage('Backup saved to your downloads.');
  };

  const restore = async () => {
    const text = await pickBackupText();
    if (text === null) return;
    const backup = parseBackup(text);
    if (typeof backup === 'string') {
      setMessage(backup);
      return;
    }
    const result = await learnersApi.restoreBackup(backup);
    setMessage(
      result.learnersAdded + result.sessionsAdded === 0
        ? 'Everything in that backup is already on this device.'
        : `Added ${result.learnersAdded} learner(s) and ${result.sessionsAdded} session(s).`
    );
  };

  return (
    <View style={styles.section}>
      <Text style={styles.title}>backup</Text>
      <Text style={styles.body}>
        Progress is saved in this browser only. A backup file keeps it safe if the browser clears
        its data, and moves it to another device.
      </Text>
      <Text style={styles.muted}>Last backup: {formatDay(learnersApi.lastBackupAt)}</Text>
      {available ? (
        <>
          <PrimaryButton label="Save Backup File" onPress={save} />
          <PrimaryButton label="Restore From File" onPress={restore} />
        </>
      ) : (
        <Text style={styles.body}>Backups are available in the web version for now.</Text>
      )}
      {message ? <Text style={styles.message}>{message}</Text> : null}
      <LinkButton label="Back" onPress={onDone} />
    </View>
  );
}

export function LearnerScreen({ learnersApi, onClose }: LearnerScreenProps) {
  const { learners, active } = learnersApi;
  const [mode, setMode] = useState<Mode>(learners.length === 0 ? 'add' : 'pick');
  const effectiveMode = learners.length === 0 && mode !== 'backup' ? 'add' : mode;

  return (
    <View style={styles.screen}>
      <View style={styles.logo}>
        <LogoWithTagline
          colors={{
            logoMath: logoTheme.logoMath,
            logoFlash: logoTheme.logoFlash,
            tagline: logoTheme.tagline,
          }}
        />
      </View>

      {effectiveMode === 'add' ? (
        <>
          <AddLearner
            isFirst={learners.length === 0}
            onSave={async input => {
              await learnersApi.addLearner(input);
              onClose?.();
              setMode('pick');
            }}
            onCancel={learners.length > 0 ? () => setMode('pick') : undefined}
          />
          {learners.length === 0 ? (
            <LinkButton label="Restore from a backup file" onPress={() => setMode('backup')} />
          ) : null}
        </>
      ) : null}

      {effectiveMode === 'pick' ? (
        <View style={styles.section}>
          <Text style={styles.title}>who&apos;s practicing?</Text>
          {learners.map(learner => (
            <Pressable
              key={learner.id}
              accessibilityRole="button"
              onPress={async () => {
                await learnersApi.selectLearner(learner.id);
                onClose?.();
              }}
              style={({ pressed }) => [
                styles.card,
                styles.cardRow,
                pressed && styles.cardPressed,
                learner.id === active?.id && styles.cardActive,
              ]}
            >
              <LearnerBadge learner={learner} />
              <Text style={styles.cardName}>{learner.name}</Text>
            </Pressable>
          ))}
          <PrimaryButton label="Add Learner" onPress={() => setMode('add')} />
          <View style={styles.footerRow}>
            <LinkButton label="Manage" onPress={() => setMode('manage')} />
            <LinkButton label="Backup" onPress={() => setMode('backup')} />
            {onClose && active ? <LinkButton label="Back" onPress={onClose} /> : null}
          </View>
        </View>
      ) : null}

      {effectiveMode === 'manage' ? (
        <ManageLearners
          learners={learners}
          onRemove={learnerId => learnersApi.removeLearner(learnerId)}
          onDone={() => setMode('pick')}
        />
      ) : null}

      {effectiveMode === 'backup' ? (
        <BackupPanel learnersApi={learnersApi} onDone={() => setMode('pick')} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingBottom: 32,
  },
  logo: {
    alignItems: 'center',
    marginBottom: 12,
  },
  section: {
    width: '100%',
    alignItems: 'stretch',
  },
  title: {
    fontFamily: 'Nunito_700Bold',
    fontSize: 26,
    color: c.title,
    textAlign: 'center',
    marginBottom: 8,
  },
  body: {
    fontFamily: 'Archivo_400Regular',
    fontSize: 15,
    lineHeight: 21,
    color: c.body,
    textAlign: 'center',
    marginBottom: 12,
  },
  muted: {
    fontFamily: 'Archivo_400Regular',
    fontSize: 13,
    color: c.muted,
    textAlign: 'center',
    marginBottom: 12,
  },
  message: {
    fontFamily: 'Archivo_400Regular',
    fontSize: 14,
    color: c.body,
    textAlign: 'center',
    marginTop: 4,
  },
  label: {
    fontFamily: 'Nunito_700Bold',
    fontSize: 14,
    color: c.body,
    marginTop: 8,
    marginBottom: 6,
  },
  input: {
    height: 44,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 18,
    fontFamily: 'Archivo_400Regular',
    color: c.body,
    backgroundColor: c.inputBg,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  colorRow: {
    flexDirection: 'row',
    gap: 14,
    marginBottom: 8,
  },
  colorDot: {
    width: 34,
    height: 34,
    borderRadius: 17,
  },
  colorDotSelected: {
    borderWidth: 3,
    borderColor: c.selectedRing,
  },
  consentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginTop: 14,
    marginBottom: 16,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    backgroundColor: c.inputBg,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
    elevation: 2,
    marginTop: 2,
  },
  checkboxOn: {
    backgroundColor: c.checkFill,
  },
  checkMark: {
    color: c.primaryText,
    fontSize: 16,
    fontFamily: 'Nunito_700Bold',
  },
  consentText: {
    flex: 1,
    fontFamily: 'Archivo_400Regular',
    fontSize: 14,
    lineHeight: 20,
    color: c.body,
  },
  primaryBtn: {
    alignSelf: 'center',
    width: 215,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.5,
    shadowRadius: 6,
    elevation: 6,
  },
  primaryBtnText: {
    color: c.primaryText,
    fontSize: 19,
    fontFamily: 'Archivo_400Regular',
  },
  linkBtn: {
    alignSelf: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  linkText: {
    fontFamily: 'Archivo_400Regular',
    fontSize: 15,
  },
  card: {
    backgroundColor: c.cardBg,
    borderRadius: 16,
    padding: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 4,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  cardPressed: {
    opacity: 0.85,
  },
  cardActive: {
    shadowOpacity: 0.45,
  },
  cardName: {
    flex: 1,
    fontFamily: 'Nunito_700Bold',
    fontSize: 20,
    color: c.body,
  },
  badge: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: c.primaryText,
    fontFamily: 'Nunito_700Bold',
  },
  confirmBox: {
    marginTop: 10,
  },
  confirmRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 20,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
});
