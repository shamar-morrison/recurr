import { Stack } from 'expo-router';
import { Tick02Icon } from '@hugeicons/core-free-icons';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  AppState,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIcon } from '@/src/components/ui/AppIcon';
import { StackHeader } from '@/src/components/ui/StackHeader';
import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { GRACE_OPTIONS } from '@/src/features/appLock/appLock';
import { useAppLock } from '@/src/features/appLock/AppLockProvider';
import { deviceCanLock, unlockMethodName } from '@/src/features/appLock/deviceAuth';

export default function AppLockScreen() {
  const { colors } = useTheme();
  const { settings, setEnabled, setGrace } = useAppLock();
  const enabled = settings?.enabled ?? false;
  const [canLock, setCanLock] = useState<boolean | null>(null);
  const [method, setMethod] = useState('Passcode');
  const [busy, setBusy] = useState(false);

  // Re-check on return: the user may have just added a passcode in device settings.
  useEffect(() => {
    const refresh = () => {
      void deviceCanLock().then(setCanLock);
      void unlockMethodName().then(setMethod);
    };
    refresh();
    const sub = AppState.addEventListener('change', (state) => state === 'active' && refresh());
    return () => sub.remove();
  }, []);

  const toggle = async (next: boolean) => {
    if (busy) return;
    setBusy(true);
    try {
      const outcome = await setEnabled(next);
      if (outcome === 'unavailable') {
        setCanLock(false);
        Alert.alert('No passcode set', 'Set a passcode in your device settings to use App lock.');
      } else if (outcome === 'lockout') {
        Alert.alert('Too many attempts', 'Unlock your device, then try again.');
      } else if (outcome === 'failed') {
        Alert.alert('Could not verify', 'Please try again.');
      }
    } catch (e) {
      console.error('App lock setting failed to save:', e);
      Alert.alert('Could not save', 'App lock was not changed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  // Turning the lock off stays possible even if the device lost its passcode.
  const switchDisabled = busy || canLock === null || (!enabled && !canLock);

  return (
    <>
      <Stack.Screen
        options={{ headerShown: true, header: () => <StackHeader title="App lock" showBack /> }}
      />
      <SafeAreaView
        style={[styles.container, { backgroundColor: colors.background }]}
        edges={['bottom']}
      >
        <ScrollView contentContainerStyle={styles.content}>
          <View style={[styles.card, { backgroundColor: colors.card }]}>
            <View style={styles.row}>
              <View style={styles.rowText}>
                <Text style={[styles.rowLabel, { color: colors.text }]}>
                  {method === 'Passcode' ? 'Require passcode' : `Require ${method}`}
                </Text>
                <Text style={[styles.rowHint, { color: colors.secondaryText }]}>
                  {canLock === false && !enabled
                    ? 'Set a passcode in your device settings to use App lock.'
                    : 'Unlock Recurr when you open it. Your device passcode works too.'}
                </Text>
              </View>
              <Switch
                value={enabled}
                onValueChange={(next) => void toggle(next)}
                disabled={switchDisabled}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor={colors.card}
                accessibilityLabel="App lock"
                testID="appLockSwitch"
              />
            </View>
          </View>

          {enabled && (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.secondaryText }]}>
                REQUIRE UNLOCK
              </Text>
              <View style={[styles.card, { backgroundColor: colors.card }]}>
                {GRACE_OPTIONS.map((option, i) => {
                  const selected = settings?.graceMs === option.ms;
                  return (
                    <Pressable
                      key={option.ms}
                      onPress={() => void setGrace(option.ms)}
                      style={[
                        styles.row,
                        i > 0 && {
                          borderTopWidth: StyleSheet.hairlineWidth,
                          borderTopColor: colors.border,
                        },
                      ]}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: selected }}
                      testID={`appLockGrace_${option.ms}`}
                    >
                      <Text style={[styles.optionLabel, { color: colors.text }]}>
                        {option.label}
                      </Text>
                      {selected && <AppIcon icon={Tick02Icon} color={colors.tint} size={20} />}
                    </Pressable>
                  );
                })}
              </View>
              <Text style={[styles.note, { color: colors.secondaryText }]}>
                How long Recurr can stay in the background before it asks you to unlock.
              </Text>
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: SPACING.xl, gap: SPACING.xl },
  section: { gap: SPACING.sm },
  sectionTitle: {
    fontSize: FONT_SIZE.md,
    fontFamily: FONT_FAMILY.semiBold,
    marginLeft: SPACING.xs,
    letterSpacing: 0.5,
  },
  card: { borderRadius: BORDER_RADIUS.surface, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
    minHeight: 52,
  },
  rowText: { flex: 1, minWidth: 0, gap: 4 },
  rowLabel: { fontSize: FONT_SIZE.lg, fontFamily: FONT_FAMILY.semiBold },
  rowHint: { fontSize: FONT_SIZE.sm, fontFamily: FONT_FAMILY.medium },
  optionLabel: { flex: 1, fontSize: FONT_SIZE.lg, fontFamily: FONT_FAMILY.medium },
  note: { fontSize: FONT_SIZE.sm, fontFamily: FONT_FAMILY.medium, marginLeft: SPACING.xs },
});
