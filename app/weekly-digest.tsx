import { Stack } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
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

import { ReminderTimeSelectorModal } from '@/src/components/ReminderTimeSelectorModal';
import { Button } from '@/src/components/ui/Button';
import { StackHeader } from '@/src/components/ui/StackHeader';
import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { useAuth } from '@/src/features/auth/AuthProvider';
import { buildDigest, digestFireTimes } from '@/src/features/digest/digest';
import { dayName, digestTimeLabel } from '@/src/features/digest/digestLabels';
import type { DigestSettings } from '@/src/features/digest/digestSettings';
import {
  openAppNotificationSettings,
  requestNotificationPermissions,
} from '@/src/features/notifications/notificationService';
import { useNotificationStatus } from '@/src/features/notifications/useNotificationStatus';
import { useSubscriptionsQuery } from '@/src/features/subscriptions/subscriptionsHooks';
import { useDayKey } from '@/src/hooks/useDayKey';
import { appLocale } from '@/src/i18n';

const DAYS = [0, 1, 2, 3, 4, 5, 6];
export default function WeeklyDigestScreen() {
  const { colors } = useTheme();
  const { settings, setWeeklyDigest } = useAuth();
  const digest = settings.weeklyDigest;
  const notificationsOn = useNotificationStatus();
  const subs = useSubscriptionsQuery().data;
  const today = useDayKey();
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);

  const save = async (next: DigestSettings) => {
    try {
      await setWeeklyDigest(next);
    } catch {
      Alert.alert(
        'Could not save',
        'Your weekly summary setting was not changed. Please try again.'
      );
    }
  };

  const toggle = async (on: boolean) => {
    if (busy) return;
    // Busy only while the permission prompt is up: the save itself applies at
    // once and can stay pending offline, which mustn't lock the switch.
    setBusy(true);
    try {
      if (on && !(await requestNotificationPermissions({ silent: true }))) {
        Alert.alert(
          'Notifications are off',
          'Allow notifications for Recurr to get a weekly summary.',
          [
            { text: 'Not now', style: 'cancel' },
            { text: 'Open settings', onPress: openAppNotificationSettings },
          ]
        );
        return;
      }
    } finally {
      setBusy(false);
    }
    void save({ ...digest, enabled: on });
  };

  // "Next summary" must move on once that time passes while the screen is
  // open, and when the app comes back to it.
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'active' && setTick((t) => t + 1));
    return () => sub.remove();
  }, []);

  // What the next summary will say, from the same code that schedules it.
  const next = useMemo(() => {
    if (!digest.enabled) return null;
    const [fireAt] = digestFireTimes(digest, new Date());
    return {
      fireAt,
      content: buildDigest(subs ?? [], fireAt, settings.currency, { hidden: false }),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- today and tick refresh "now"
  }, [digest, subs, settings.currency, today, tick]);
  useEffect(() => {
    if (!next) return;
    const wait = +next.fireAt - Date.now() + 1000;
    // setTimeout can't wait longer than about 24.8 days.
    if (wait > 2 ** 31 - 1) return;
    const timer = setTimeout(() => setTick((t) => t + 1), Math.max(0, wait));
    return () => clearTimeout(timer);
  }, [next]);

  return (
    <>
      <Stack.Screen
        options={{
          headerShown: true,
          header: () => <StackHeader title="Weekly summary" showBack />,
        }}
      />
      <SafeAreaView
        style={[styles.container, { backgroundColor: colors.background }]}
        edges={['bottom']}
      >
        <ScrollView contentContainerStyle={styles.content}>
          {notificationsOn === false && digest.enabled && (
            <View
              style={[styles.card, styles.warning, { backgroundColor: colors.negativeBackground }]}
              testID="digestNotificationsOff"
            >
              <Text style={[styles.rowLabel, { color: colors.text }]}>Notifications are off</Text>
              <Text style={[styles.hint, { color: colors.secondaryText }]}>
                Your weekly summary can’t arrive until notifications are allowed for Recurr.
              </Text>
              <Button title="Turn on notifications" onPress={openAppNotificationSettings} />
            </View>
          )}

          <View style={[styles.card, { backgroundColor: colors.card }]}>
            <View style={styles.row}>
              <View style={styles.rowText}>
                <Text style={[styles.rowLabel, { color: colors.text }]}>Weekly summary</Text>
                <Text style={[styles.hint, { color: colors.secondaryText }]}>
                  One notification with the week’s charges. Weeks without charges are skipped.
                </Text>
              </View>
              <Switch
                value={digest.enabled}
                onValueChange={(on) => void toggle(on)}
                disabled={busy}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor={colors.card}
                accessibilityLabel="Weekly summary"
                testID="digestSwitch"
              />
            </View>
          </View>

          {digest.enabled && (
            <>
              <View style={styles.section}>
                <Text style={[styles.sectionTitle, { color: colors.secondaryText }]}>DAY</Text>
                <View style={styles.days}>
                  {DAYS.map((day) => {
                    const selected = digest.weekday === day;
                    return (
                      <Pressable
                        key={day}
                        onPress={() => void save({ ...digest, weekday: day })}
                        style={[
                          styles.day,
                          { backgroundColor: selected ? colors.primary : colors.card },
                        ]}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: selected }}
                        accessibilityLabel={dayName(day, 'long')}
                        testID={`digestDay_${day}`}
                      >
                        <Text
                          style={[
                            styles.dayText,
                            { color: selected ? colors.onPrimary : colors.text },
                          ]}
                        >
                          {dayName(day, 'short')}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.section}>
                <Text style={[styles.sectionTitle, { color: colors.secondaryText }]}>TIME</Text>
                <Pressable
                  onPress={() => setPicking(true)}
                  style={[styles.card, styles.row, { backgroundColor: colors.card }]}
                  testID="digestTime"
                >
                  <Text style={[styles.rowLabel, { color: colors.text, flex: 1 }]}>
                    {digestTimeLabel(digest.hour, digest.minute)}
                  </Text>
                  <Text style={[styles.change, { color: colors.tint }]}>Change</Text>
                </Pressable>
                <Text style={[styles.hint, styles.note, { color: colors.secondaryText }]}>
                  Before noon, a summary covers that day and the next six. Later, it covers the next
                  seven days.
                </Text>
              </View>

              {next && (
                <View
                  style={[styles.card, styles.preview, { backgroundColor: colors.card }]}
                  testID="digestPreview"
                >
                  <Text style={[styles.hint, { color: colors.secondaryText }]}>
                    Next summary:{' '}
                    {next.fireAt.toLocaleDateString(appLocale(), {
                      weekday: 'long',
                      month: 'long',
                      day: 'numeric',
                    })}{' '}
                    at {digestTimeLabel(next.fireAt.getHours(), next.fireAt.getMinutes())}
                  </Text>
                  {next.content ? (
                    <>
                      <Text style={[styles.rowLabel, { color: colors.text }]}>
                        {next.content.title}
                      </Text>
                      <Text style={[styles.hint, { color: colors.text }]}>{next.content.body}</Text>
                    </>
                  ) : (
                    <Text style={[styles.rowLabel, { color: colors.text }]}>
                      No charges that week, so it will be skipped.
                    </Text>
                  )}
                </View>
              )}
            </>
          )}
        </ScrollView>
      </SafeAreaView>

      <ReminderTimeSelectorModal
        visible={picking}
        selectedHour={digest.hour}
        onSelect={(hour) => {
          setPicking(false);
          if (hour !== null) void save({ ...digest, hour, minute: 0 });
        }}
        onClose={() => setPicking(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: SPACING.xl, gap: SPACING.xl },
  card: { borderRadius: BORDER_RADIUS.surface, overflow: 'hidden' },
  warning: { padding: SPACING.lg, gap: SPACING.sm },
  section: { gap: SPACING.sm },
  sectionTitle: {
    fontSize: FONT_SIZE.md,
    fontFamily: FONT_FAMILY.semiBold,
    marginLeft: SPACING.xs,
    letterSpacing: 0.5,
  },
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
  hint: { fontSize: FONT_SIZE.sm, fontFamily: FONT_FAMILY.medium, lineHeight: 18 },
  note: { marginLeft: SPACING.xs },
  change: { fontSize: FONT_SIZE.md, fontFamily: FONT_FAMILY.semiBold },
  days: { flexDirection: 'row', gap: SPACING.xs },
  day: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: SPACING.md,
    borderRadius: BORDER_RADIUS.control,
  },
  dayText: { fontSize: FONT_SIZE.sm, fontFamily: FONT_FAMILY.semiBold },
  preview: { padding: SPACING.lg, gap: SPACING.xs },
});
