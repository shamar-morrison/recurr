import { router, Stack } from 'expo-router';
import {
  FilterIcon,
  FlaskConicalIcon,
  Notification01Icon,
  NotificationOff01Icon,
} from '@hugeicons/core-free-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getCategoryColors } from '@/constants/colors';
import { ServiceLogo } from '@/src/components/ServiceLogo';
import { BaseModal } from '@/src/components/ui/BaseModal';
import { BaseModalListItem } from '@/src/components/ui/BaseModalListItem';
import { Button } from '@/src/components/ui/Button';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { AppIcon } from '@/src/components/ui/AppIcon';
import { StackHeader } from '@/src/components/ui/StackHeader';
import { TrialBadge } from '@/src/components/ui/TrialBadge';
import { getServiceDomain } from '@/src/constants/services';
import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import {
  cancelNotification,
  hasUpcomingReminder,
  isSnoozedActive,
  latestTrialSnoozeTime,
  snoozeDaysFitTrial,
  openAppNotificationSettings,
  scheduleSubscriptionReminder,
  snoozeSubscriptionReminder,
  snoozeSubscriptionReminderUntil,
  withSnoozeLock,
} from '@/src/features/notifications/notificationService';
import { useNotificationStatus } from '@/src/features/notifications/useNotificationStatus';
import { cancellationState } from '@/src/features/subscriptions/cancellation';
import { useDayKey } from '@/src/hooks/useDayKey';
import { useCategories } from '@/src/features/subscriptions/hooks';
import { getSubscription } from '@/src/features/subscriptions/subscriptionsRepo';
import { getTrialInfo, TRIAL_URGENT_DAYS } from '@/src/features/subscriptions/subscriptionsUtils';
import {
  useSubscriptionsQuery,
  useUpsertSubscriptionMutation,
} from '@/src/features/subscriptions/subscriptionsHooks';
import { Subscription, SubscriptionCategory } from '@/src/features/subscriptions/types';
import { scheduleTestNotification } from '@/src/utils/devUtils';
import { appLocale, t } from '@/src/i18n';
import { categoryLabel, reminderLabel } from '@/src/i18n/labels';

type FilterCategory = SubscriptionCategory | 'All';

/** A reminder is set and the subscription isn't archived, cancelled or ended. */
function hasActiveReminder(s: Subscription, day: Date): boolean {
  return (
    Boolean(s.reminderDays && s.reminderDays > 0) &&
    !s.isArchived &&
    cancellationState(s, day).kind === 'active'
  );
}

export default function RemindersScreen() {
  const insets = useSafeAreaInsets();
  const subscriptionsQuery = useSubscriptionsQuery();
  const upsertMutation = useUpsertSubscriptionMutation();
  const { colors } = useTheme();
  const { allCategories, customCategories } = useCategories();

  const [selectedCategory, setSelectedCategory] = useState<FilterCategory>('All');
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [isClearingAll, setIsClearingAll] = useState(false);
  const [snoozeTarget, setSnoozeTarget] = useState<Subscription | null>(null);
  const [isSnoozing, setIsSnoozing] = useState(false);
  const [unsnoozeId, setUnsnoozeId] = useState<string | null>(null);
  const [showCustomDatePicker, setShowCustomDatePicker] = useState(false);
  const [customDate, setCustomDate] = useState(() => new Date(Date.now() + 24 * 60 * 60 * 1000));
  // null = still checking; the disabled banner stays hidden until we know
  // the OS status. Refreshes on focus + app foreground (see hook).
  const notificationsEnabled = useNotificationStatus();

  const dayKey = useDayKey();
  const activeReminders = useMemo(() => {
    const day = new Date(dayKey);
    return (subscriptionsQuery.data ?? []).filter((s) => hasActiveReminder(s, day));
  }, [subscriptionsQuery.data, dayKey]);

  const subscriptionsWithReminders = useMemo(
    () =>
      selectedCategory === 'All'
        ? activeReminders
        : activeReminders.filter((s) => s.category === selectedCategory),
    [activeReminders, selectedCategory]
  );

  // Get unique categories that have reminders set
  const categoriesWithReminders = useMemo(() => {
    const categories = new Set(activeReminders.map((s) => s.category));
    return Array.from(categories);
  }, [activeReminders]);

  const getReminderLabel = useCallback(
    (days: number | null | undefined) => reminderLabel(days),
    []
  );

  const handleRemoveReminder = useCallback(
    async (subscription: Subscription) => {
      Alert.alert(
        t('reminders.removeTitle'),
        t('reminders.removeBody', { name: subscription.serviceName }),
        [
          { text: t('common.cancel'), style: 'cancel' },
          {
            text: t('common.remove'),
            style: 'destructive',
            onPress: async () => {
              try {
                // Cancel the notification
                if (subscription.notificationId) {
                  await cancelNotification(subscription.notificationId);
                }
                // Update the subscription
                await upsertMutation.mutateAsync({
                  ...subscription,
                  reminderDays: null,
                  notificationId: null,
                  snoozedUntil: null,
                });
              } catch (e) {
                console.error('[reminders] Failed to remove reminder:', e);
                Alert.alert(t('common.error'), t('reminders.removeFailed'));
              }
            },
          },
        ]
      );
    },
    [upsertMutation]
  );

  const handleEditSubscription = useCallback((subscriptionId: string) => {
    router.push({
      pathname: '/(tabs)/(home)/subscription-editor',
      params: { id: subscriptionId },
    });
  }, []);

  const handleClearAll = useCallback(() => {
    if (subscriptionsWithReminders.length === 0) return;

    Alert.alert(
      t('reminders.clearAllTitle'),
      t('reminders.clearAllBody', { count: subscriptionsWithReminders.length }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('reminders.clearAll'),
          style: 'destructive',
          onPress: async () => {
            setIsClearingAll(true);
            try {
              const results = await Promise.allSettled(
                subscriptionsWithReminders.map(async (sub) => {
                  try {
                    if (sub.notificationId) {
                      await cancelNotification(sub.notificationId);
                    }
                    await upsertMutation.mutateAsync({
                      ...sub,
                      reminderDays: null,
                      notificationId: null,
                      snoozedUntil: null,
                    });
                    return sub.id;
                  } catch (err) {
                    console.error(
                      `[reminders] Failed to clear reminder for ${sub.serviceName}:`,
                      err
                    );
                    throw new Error(sub.serviceName); // Throw service name to identify failure
                  }
                })
              );

              const failures = results
                .filter((r): r is PromiseRejectedResult => r.status === 'rejected')
                .map((r) => r.reason.message);

              if (failures.length > 0) {
                Alert.alert(
                  t('reminders.partialTitle'),
                  t('reminders.partialBody', { names: failures.join(', ') })
                );
              } else {
                Alert.alert(t('reminders.successTitle'), t('reminders.clearedAll'));
              }
            } catch (e) {
              console.error('[reminders] Unexpected error during bulk clear:', e);
              Alert.alert(t('common.error'), t('reminders.unexpected'));
            } finally {
              setIsClearingAll(false);
            }
          },
        },
      ]
    );
  }, [subscriptionsWithReminders, upsertMutation]);

  // Refetch on foreground so the expired-snooze cleanup below runs promptly
  // instead of waiting for an unrelated mutation or manual refresh.
  const refetchSubscriptions = subscriptionsQuery.refetch;
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void refetchSubscriptions();
      }
    });
    return () => sub.remove();
  }, [refetchSubscriptions]);

  // Clear expired snoozes back to null once their snoozedUntil timestamp passes.
  // Also re-schedules the regular ongoing reminder — without this the
  // subscription would be left with no future notification (the snooze
  // replaced the original when it was set). Guarded by the shared snooze
  // lock so a concurrent tray/picker snooze can't interleave; duplicate
  // clears are idempotent no-ops (same payload) if the effect re-runs.
  // Note: depends on the stable mutateAsync (not the whole mutation object,
  // whose identity changes after each mutation and would re-trigger this).
  const upsertAsync = upsertMutation.mutateAsync;
  useEffect(() => {
    const subs = subscriptionsQuery.data ?? [];
    const expired = subs.filter(
      (s) => typeof s.snoozedUntil === 'number' && s.snoozedUntil <= Date.now()
    );
    if (expired.length === 0) return;
    (async () => {
      await Promise.allSettled(
        expired.map((s) =>
          withSnoozeLock(s.id, async () => {
            // Re-read: the row may have changed since this effect snapshot
            // (editor save, tray snooze) — or have been deleted. Only proceed
            // on the fresh row; never recreate from a stale snapshot.
            const fresh = await getSubscription(s.userId, s.id);
            if (
              !fresh ||
              typeof fresh.snoozedUntil !== 'number' ||
              fresh.snoozedUntil > Date.now()
            ) {
              return;
            }
            const target = fresh;
            if (target.reminderDays && target.reminderDays > 0) {
              // Schedule the replacement FIRST (same ordering guarantee as
              // un-snooze): a failure preserves the row for a later retry.
              const notificationId = await scheduleSubscriptionReminder(
                target,
                target.reminderDays,
                target.reminderHour ?? 12
              );
              if (
                !notificationId &&
                !(await hasUpcomingReminder(target, target.reminderDays, target.reminderHour ?? 12))
              ) {
                // Nothing to replace it with (e.g. this trial's warning was
                // already delivered): just clear the expired snooze.
                if (target.notificationId) {
                  await cancelNotification(target.notificationId);
                }
                await upsertAsync({ ...target, notificationId: null, snoozedUntil: null });
                return;
              }
              if (!notificationId) {
                // Reschedule failed (e.g. permissions revoked): keep the row
                // untouched so a later run retries instead of dropping the
                // reminder permanently.
                console.log(
                  '[reminders] Expiry reschedule failed; keeping snooze for retry:',
                  s.id
                );
                return;
              }
              if (target.notificationId) {
                await cancelNotification(target.notificationId);
              }
              await upsertAsync({ ...target, notificationId, snoozedUntil: null });
            } else {
              await upsertAsync({ ...target, notificationId: null, snoozedUntil: null });
            }
          })
        )
      );
    })();
  }, [subscriptionsQuery.data, upsertAsync]);

  const persistSnoozeResult = useCallback(
    async (
      subscription: Subscription,
      result: { notificationId: string | null; snoozedUntil: number | null }
    ) => {
      if (!result.notificationId || !result.snoozedUntil) {
        Alert.alert(t('common.error'), t('reminders.snoozeFailed'));
        return;
      }
      try {
        const saved = await upsertMutation.mutateAsync({
          ...subscription,
          notificationId: result.notificationId,
          snoozedUntil: result.snoozedUntil,
        });
        if (saved.pendingSync === true) {
          console.log('[reminders] Snooze saved locally; Firestore sync pending');
        }
        setSnoozeTarget(null);
        setShowCustomDatePicker(false);
      } catch (e) {
        console.error('[reminders] Failed to persist snooze:', e);
        Alert.alert(t('common.error'), t('reminders.snoozeFailed'));
      }
    },
    [upsertMutation]
  );

  const handleSnoozeDays = useCallback(
    async (subscription: Subscription, days: number) => {
      // Re-check at tap time: the option may have been offered before midnight.
      if (!snoozeDaysFitTrial(subscription, days)) {
        Alert.alert(
          t('reminders.trialEndsFirst'),
          t('reminders.trialTooSoon', { name: subscription.serviceName })
        );
        return;
      }
      setIsSnoozing(true);
      try {
        // Guarded: shares the in-flight lock with the tray action handler,
        // so a double-tap (or tray+picker race) can't schedule twice.
        const result = await withSnoozeLock(subscription.id, () =>
          snoozeSubscriptionReminder(subscription, days)
        );
        if (!result) return; // duplicate in-flight — first call handles it
        await persistSnoozeResult(subscription, result);
      } finally {
        setIsSnoozing(false);
      }
    },
    [persistSnoozeResult]
  );

  const handleSnoozeCustomDate = useCallback(
    async (date: Date) => {
      if (!snoozeTarget) return;
      const hour = snoozeTarget.reminderHour ?? 12;
      const snoozeDate = new Date(date);
      snoozeDate.setHours(hour, 0, 0, 0);
      if (snoozeDate.getTime() <= Date.now()) {
        Alert.alert(t('reminders.invalidDate'), t('reminders.pickFuture'));
        return;
      }
      const trialLimit = latestTrialSnoozeTime(snoozeTarget);
      if (trialLimit !== null && snoozeDate.getTime() > trialLimit) {
        Alert.alert(
          t('reminders.trialEndsFirst'),
          t('reminders.trialEndsOn', {
            name: snoozeTarget.serviceName,
            date: formatSnoozedUntil(trialLimit + 60 * 60 * 1000),
          })
        );
        return;
      }
      setIsSnoozing(true);
      try {
        const result = await withSnoozeLock(snoozeTarget.id, () =>
          snoozeSubscriptionReminderUntil(snoozeTarget, snoozeDate)
        );
        if (!result) return; // duplicate in-flight — first call handles it
        await persistSnoozeResult(snoozeTarget, result);
      } finally {
        setIsSnoozing(false);
      }
    },
    [snoozeTarget, persistSnoozeResult]
  );

  const handleUnsnooze = useCallback(
    async (subscription: Subscription) => {
      setUnsnoozeId(subscription.id);
      try {
        // Same lock as the snooze paths so a tray snooze can't interleave.
        await withSnoozeLock(subscription.id, async () => {
          // Fresh-read protection (same hazard as the editor clobber fixes):
          // operate on the latest persisted row, never the possibly-stale
          // snapshot the list rendered from.
          const fresh = await getSubscription(subscription.userId, subscription.id);
          if (!fresh) {
            Alert.alert(t('common.error'), t('reminders.notFound'));
            return;
          }
          if (!isSnoozedActive(fresh)) return; // already cleared elsewhere — no-op

          // No ongoing reminder to restore: cancel + clear as before.
          if (!fresh.reminderDays || fresh.reminderDays <= 0) {
            if (fresh.notificationId) {
              await cancelNotification(fresh.notificationId);
            }
            const cleared = await upsertMutation.mutateAsync({
              ...fresh,
              notificationId: null,
              snoozedUntil: null,
            });
            if (cleared.pendingSync === true) {
              console.log('[reminders] Un-snooze saved locally; Firestore sync pending');
            }
            return;
          }

          // Re-schedule the replacement FIRST: if scheduling fails (e.g.
          // permissions revoked), the live snooze stays intact for a retry —
          // cancelling first would leave no reminder at all.
          const notificationId = await scheduleSubscriptionReminder(
            fresh,
            fresh.reminderDays,
            fresh.reminderHour ?? 12
          );
          if (
            !notificationId &&
            !(await hasUpcomingReminder(fresh, fresh.reminderDays, fresh.reminderHour ?? 12))
          ) {
            // Nothing to restore (e.g. this trial's warning was already
            // delivered): un-snoozing just clears the snooze.
            if (fresh.notificationId) {
              await cancelNotification(fresh.notificationId);
            }
            await upsertMutation.mutateAsync({
              ...fresh,
              notificationId: null,
              snoozedUntil: null,
            });
            return;
          }
          if (!notificationId) {
            Alert.alert(t('reminders.rescheduleFailed'), t('reminders.rescheduleFailedBody'));
            return;
          }
          if (fresh.notificationId) {
            await cancelNotification(fresh.notificationId);
          }
          const saved = await upsertMutation.mutateAsync({
            ...fresh,
            notificationId,
            snoozedUntil: null,
          });
          if (saved.pendingSync === true) {
            console.log('[reminders] Un-snooze saved locally; Firestore sync pending');
          }
        });
      } catch (e) {
        console.error('[reminders] Failed to un-snooze:', e);
        Alert.alert(t('common.error'), t('reminders.unsnoozeFailed'));
      } finally {
        setUnsnoozeId(null);
      }
    },
    [upsertMutation]
  );

  const renderItem = useCallback(
    ({ item }: { item: Subscription }) => {
      const snoozed = isSnoozedActive(item);
      const trial = getTrialInfo(item);
      const onTrial = Boolean(trial?.active) && item.status !== 'Paused';
      const busy = unsnoozeId === item.id;
      const dotColor = getCategoryColors(
        item.category,
        customCategories.find((c) => c.name === item.category)?.color
      ).text;
      return (
        <Pressable
          onPress={() => handleEditSubscription(item.id)}
          style={[styles.row, { backgroundColor: colors.card }]}
          testID={`reminderRow_${item.id}`}
        >
          <ServiceLogo
            serviceName={item.serviceName}
            domain={getServiceDomain(item.serviceName)}
            size={52}
          />

          <View style={styles.rowMain}>
            <View style={styles.titleRow}>
              <View style={[styles.categoryDot, { backgroundColor: dotColor }]} />
              <Text style={[styles.rowTitle, { color: colors.text, flex: 1 }]} numberOfLines={1}>
                {item.serviceName}
              </Text>
              {onTrial && (
                <TrialBadge urgent={(trial?.daysLeft ?? Infinity) <= TRIAL_URGENT_DAYS} />
              )}
            </View>

            {snoozed && item.snoozedUntil ? (
              <View
                style={[
                  styles.snoozedPill,
                  { backgroundColor: 'rgba(247,144,9,0.12)', borderColor: colors.warning },
                ]}
              >
                <Text style={[styles.snoozedPillText, { color: colors.warning }]}>
                  {t('reminders.snoozedTo', { date: formatSnoozedUntil(item.snoozedUntil) })}
                </Text>
              </View>
            ) : (
              <View style={styles.reminderRow}>
                <AppIcon icon={Notification01Icon} color={colors.tint} size={14} />
                <Text style={[styles.reminderText, { color: colors.tint }]}>
                  {getReminderLabel(item.reminderDays)}
                </Text>
              </View>
            )}
          </View>

          <View style={styles.rowRight}>
            <Text style={[styles.rowAmount, { color: colors.text }]}>
              {formatMoney(item.amount, item.currency)}
            </Text>
            {snoozed ? (
              <Pressable
                onPress={() => void handleUnsnooze(item)}
                disabled={busy}
                style={[
                  styles.snoozeButton,
                  styles.unsnoozeButton,
                  { borderColor: colors.warning, opacity: busy ? 0.6 : 1 },
                ]}
                testID={`unsnoozeButton_${item.id}`}
              >
                <Text style={[styles.snoozeButtonText, { color: colors.warning }]}>
                  {busy ? t('reminders.working') : t('reminders.unsnooze')}
                </Text>
              </Pressable>
            ) : (
              <Pressable
                onPress={() => setSnoozeTarget(item)}
                style={styles.snoozeButton}
                testID={`snoozeButton_${item.id}`}
              >
                <Text style={[styles.snoozeButtonText, { color: colors.tint }]}>
                  {t('reminders.snooze')}
                </Text>
              </Pressable>
            )}
          </View>
        </Pressable>
      );
    },
    [getReminderLabel, handleEditSubscription, handleUnsnooze, unsnoozeId, customCategories, colors]
  );

  const keyExtractor = useCallback((item: Subscription) => item.id, []);

  // Free trials: only offer snoozes that still fire before the trial converts.
  // Re-evaluated on a new day too: options offered before midnight may no
  // longer fit before the trial deadline after it.
  const snoozeOptions = useMemo(() => {
    if (!snoozeTarget) return { presets: SNOOZE_PRESETS, allowCustom: true, trialLimit: null };
    const trialLimit = latestTrialSnoozeTime(snoozeTarget);
    if (trialLimit === null) return { presets: SNOOZE_PRESETS, allowCustom: true, trialLimit };
    return {
      presets: SNOOZE_PRESETS.filter((p) => snoozeDaysFitTrial(snoozeTarget, p.days)),
      allowCustom: snoozeDaysFitTrial(snoozeTarget, 1),
      trialLimit,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- dayKey invalidates "now"
  }, [snoozeTarget, dayKey]);

  const ListEmptyComponent = useMemo(
    () => (
      <EmptyState
        icon={<AppIcon icon={NotificationOff01Icon} color={colors.secondaryText} size={48} />}
        title={selectedCategory === 'All' ? t('reminders.emptyTitle') : t('reminders.noneFound')}
        description={
          selectedCategory === 'All'
            ? t('reminders.emptyHint')
            : t('reminders.noneFoundHint', { category: categoryLabel(selectedCategory) })
        }
        size="lg"
        action={
          selectedCategory === 'All' ? (
            <Button
              title={t('reminders.viewSubscriptions')}
              onPress={() => router.push('/(tabs)/(home)/subscriptions')}
            />
          ) : (
            <Button title={t('reminders.clearFilter')} onPress={() => setSelectedCategory('All')} />
          )
        }
      />
    ),
    [selectedCategory, colors]
  );

  const ListHeaderComponent = useMemo(() => {
    if (subscriptionsWithReminders.length === 0) return null;

    return (
      <View style={styles.header}>
        <Text style={[styles.headerCount, { color: colors.secondaryText }]}>
          {t('reminders.count', { count: subscriptionsWithReminders.length })}
          {selectedCategory !== 'All' ? ` (${categoryLabel(selectedCategory)})` : ''}
        </Text>
        <Pressable
          onPress={handleClearAll}
          style={[styles.clearAllButton, isClearingAll && { opacity: 0.7 }]}
          disabled={isClearingAll}
        >
          {isClearingAll ? (
            <ActivityIndicator size="small" color={colors.negative} />
          ) : (
            <Text style={[styles.clearAllText, { color: colors.negative }]}>
              {t('reminders.clearAll')}
            </Text>
          )}
        </Pressable>
      </View>
    );
  }, [subscriptionsWithReminders.length, selectedCategory, handleClearAll, isClearingAll, colors]);

  const headerRight = useMemo(
    () => (
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {__DEV__ && (
          <Pressable
            onPress={scheduleTestNotification}
            style={[styles.filterButton, { backgroundColor: colors.tertiaryBackground }]}
          >
            <AppIcon icon={FlaskConicalIcon} color={colors.text} size={20} />
          </Pressable>
        )}
        <Pressable
          onPress={() => setShowFilterModal(true)}
          style={[
            styles.filterButton,
            { backgroundColor: colors.tertiaryBackground },
            selectedCategory !== 'All' && { backgroundColor: colors.tint },
          ]}
        >
          <AppIcon
            icon={FilterIcon}
            color={selectedCategory !== 'All' ? '#fff' : colors.text}
            size={20}
            fill={selectedCategory !== 'All' ? '#fff' : 'transparent'}
          />
        </Pressable>
      </View>
    ),
    [selectedCategory, colors]
  );

  return (
    <>
      <Stack.Screen
        options={{
          headerShown: true,
          header: () => (
            <StackHeader
              title={t('settings.billingReminders')}
              showBack
              headerRight={headerRight}
            />
          ),
        }}
      />

      <View
        style={[
          styles.container,
          { backgroundColor: colors.background, paddingBottom: insets.bottom },
        ]}
      >
        <FlatList
          data={subscriptionsWithReminders}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          ListHeaderComponent={ListHeaderComponent}
          ListEmptyComponent={ListEmptyComponent}
          contentContainerStyle={[
            styles.listContent,
            subscriptionsWithReminders.length === 0 && styles.listContentEmpty,
          ]}
          refreshControl={
            <RefreshControl
              refreshing={Boolean(subscriptionsQuery.isFetching)}
              onRefresh={() => subscriptionsQuery.refetch()}
              tintColor={colors.tint}
            />
          }
          testID="remindersList"
        />

        {notificationsEnabled === false && (
          <View style={styles.disabledBanner} testID="notificationsDisabledBanner">
            <View style={styles.disabledBannerRow}>
              <AppIcon icon={NotificationOff01Icon} color={colors.negative} size={24} />
              <View style={styles.disabledBannerText}>
                <Text style={[styles.disabledBannerTitle, { color: colors.text }]}>
                  {t('reminders.disabledTitle')}
                </Text>
                <Text style={[styles.disabledBannerDesc, { color: colors.secondaryText }]}>
                  {t('reminders.disabledBody')}
                </Text>
              </View>
            </View>
            <Button
              title={t('reminders.enable')}
              onPress={openAppNotificationSettings}
              variant="primary"
              size="md"
              style={styles.disabledBannerButton}
              icon={<AppIcon icon={Notification01Icon} color="#fff" size={20} />}
              testID="remindersEnableNotifications"
            />
          </View>
        )}
      </View>

      {/* Category Filter Modal */}
      <BaseModal
        visible={showFilterModal}
        title={t('reminders.filterTitle')}
        onClose={() => setShowFilterModal(false)}
      >
        <FlatList<FilterCategory>
          data={['All', ...allCategories] as FilterCategory[]}
          keyExtractor={(item) => item}
          renderItem={({ item }) => {
            const isSelected = item === selectedCategory;
            const customCat = customCategories.find((c) => c.name === item);
            const categoryColors =
              item === 'All' ? null : getCategoryColors(item, customCat?.color);
            const hasReminders =
              item === 'All' || categoriesWithReminders.includes(item as SubscriptionCategory);

            const colorDot = categoryColors ? (
              <View style={[styles.filterCategoryDot, { backgroundColor: categoryColors.text }]} />
            ) : null;

            return (
              <BaseModalListItem
                label={item === 'All' ? t('home.all') : categoryLabel(item)}
                isSelected={isSelected}
                disabled={!hasReminders && (item as string) !== 'All'}
                onPress={() => {
                  setSelectedCategory(item);
                  setShowFilterModal(false);
                }}
                leftElement={colorDot}
              />
            );
          }}
          showsVerticalScrollIndicator={false}
        />
      </BaseModal>

      {/* Snooze Picker Modal */}
      <BaseModal
        visible={snoozeTarget !== null}
        title={
          snoozeTarget
            ? t('reminders.snoozeNamed', { name: snoozeTarget.serviceName })
            : t('reminders.snoozeReminder')
        }
        onClose={() => {
          if (!isSnoozing) {
            setSnoozeTarget(null);
            setShowCustomDatePicker(false);
          }
        }}
      >
        {snoozeOptions.trialLimit !== null && (
          <Text style={[styles.trialSnoozeNote, { color: colors.secondaryText }]}>
            {snoozeOptions.presets.length === 0 && !snoozeOptions.allowCustom
              ? t('reminders.trialNoSnooze')
              : t('reminders.trialSnoozeNote', {
                  date: formatSnoozedUntil(snoozeOptions.trialLimit + 60 * 60 * 1000),
                })}
          </Text>
        )}
        {snoozeOptions.presets.map((preset) => (
          <BaseModalListItem
            key={preset.label}
            label={isSnoozing ? `${snoozeLabel(preset.days)}…` : snoozeLabel(preset.days)}
            disabled={isSnoozing}
            onPress={() => {
              if (snoozeTarget) void handleSnoozeDays(snoozeTarget, preset.days);
            }}
          />
        ))}
        {snoozeOptions.allowCustom && (
          <BaseModalListItem
            label={t('reminders.customDate')}
            disabled={isSnoozing}
            onPress={() => {
              setCustomDate(new Date(Date.now() + 24 * 60 * 60 * 1000));
              setShowCustomDatePicker(true);
            }}
          />
        )}
        {showCustomDatePicker && snoozeOptions.allowCustom && (
          <View style={styles.customDatePicker}>
            <DateTimePicker
              value={customDate}
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              minimumDate={new Date(Date.now() + 24 * 60 * 60 * 1000)}
              maximumDate={
                snoozeOptions.trialLimit !== null ? new Date(snoozeOptions.trialLimit) : undefined
              }
              onChange={(event: { type: string }, selectedDate?: Date) => {
                if (Platform.OS !== 'ios') {
                  setShowCustomDatePicker(false);
                }
                if (event.type === 'dismissed') {
                  return;
                }
                if (selectedDate) {
                  if (Platform.OS === 'ios') {
                    setCustomDate(selectedDate);
                  } else {
                    void handleSnoozeCustomDate(selectedDate);
                  }
                }
              }}
            />
            {Platform.OS === 'ios' && (
              <Button
                title={isSnoozing ? t('reminders.snoozing') : t('reminders.snoozeUntil')}
                onPress={() => void handleSnoozeCustomDate(customDate)}
              />
            )}
          </View>
        )}
      </BaseModal>
    </>
  );
}

const snoozeLabel = (days: number) =>
  days === 7 ? t('reminders.snoozeWeek') : t('reminders.snoozeDays', { count: days });

const SNOOZE_PRESETS = [
  { label: 'Snooze 1 day', days: 1 },
  { label: 'Snooze 3 days', days: 3 },
  { label: 'Snooze 1 week', days: 7 },
] as const;

function formatSnoozedUntil(snoozedUntil: number): string {
  try {
    return new Date(snoozedUntil).toLocaleDateString(appLocale(), {
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '';
  }
}

function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat(appLocale(), {
      style: 'currency',
      currency: currency || 'USD',
      maximumFractionDigits: 2,
    }).format(Number.isFinite(amount) ? amount : 0);
  } catch {
    const safe = Number.isFinite(amount) ? amount : 0;
    return `${safe.toFixed(2)} ${currency || 'USD'}`;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  trialSnoozeNote: {
    fontSize: FONT_SIZE.sm,
    lineHeight: 18,
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.md,
  },
  listContent: {
    padding: SPACING.lg,
    paddingBottom: SPACING.xxxl,
  },
  listContentEmpty: {
    flex: 1,
    justifyContent: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.lg,
  },
  headerCount: {
    flexShrink: 1,
    fontSize: FONT_SIZE.md,
    fontFamily: FONT_FAMILY.semiBold,
  },
  clearAllButton: {
    paddingHorizontal: SPACING.md,
    paddingVertical: 6,
    borderRadius: BORDER_RADIUS.control,
    backgroundColor: 'rgba(255,107,107,0.1)',
  },
  clearAllText: {
    fontSize: FONT_SIZE.md,
    fontFamily: FONT_FAMILY.semiBold,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.lg,
    paddingVertical: SPACING.lg,
    paddingHorizontal: SPACING.lg,
    borderRadius: BORDER_RADIUS.surface,
    marginBottom: SPACING.md,
  },
  rowMain: {
    flex: 1,
    minWidth: 0,
    gap: 6,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  categoryDot: {
    width: 7,
    height: 7,
    borderRadius: BORDER_RADIUS.round,
    flexShrink: 0,
  },
  rowTitle: {
    fontSize: FONT_SIZE.lg,
    fontFamily: FONT_FAMILY.bold,
    letterSpacing: -0.2,
  },
  rowDetails: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },

  billingInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  billingText: {
    fontSize: FONT_SIZE.sm,
    fontFamily: FONT_FAMILY.medium,
  },
  reminderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  reminderText: {
    fontSize: FONT_SIZE.md,
    fontFamily: FONT_FAMILY.semiBold,
  },
  rowRight: {
    alignItems: 'flex-end',
    gap: SPACING.sm,
  },
  rowAmount: {
    fontSize: FONT_SIZE.xl,
    fontFamily: FONT_FAMILY.bold,
    letterSpacing: -0.3,
  },
  removeButton: {
    padding: 6,
    borderRadius: BORDER_RADIUS.control,
    backgroundColor: 'rgba(255,107,107,0.1)',
  },

  // Disabled-notifications sticky footer
  disabledBanner: {
    marginHorizontal: SPACING.lg,
    marginBottom: SPACING.lg,
    padding: SPACING.lg,
    borderRadius: BORDER_RADIUS.surface,
    backgroundColor: 'rgba(255,107,107,0.1)',
    gap: SPACING.md,
  },
  disabledBannerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.md,
  },
  disabledBannerText: {
    flex: 1,
    gap: 2,
  },
  disabledBannerTitle: {
    fontSize: FONT_SIZE.lg,
    fontFamily: FONT_FAMILY.bold,
    letterSpacing: -0.2,
  },
  disabledBannerDesc: {
    fontSize: FONT_SIZE.md,
    fontFamily: FONT_FAMILY.medium,
    lineHeight: 20,
  },
  disabledBannerButton: {
    width: '100%',
  },

  // Filter button styles
  filterButton: {
    width: 40,
    height: 40,
    borderRadius: BORDER_RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(15,23,42,0.06)',
  },
  filterButtonActive: {},
  // Filter category dot (used in BaseModalListItem leftElement)
  filterCategoryDot: {
    width: 12,
    height: 12,
    borderRadius: BORDER_RADIUS.round,
  },
  snoozeButton: {
    paddingHorizontal: SPACING.md,
    paddingVertical: 4,
    borderRadius: BORDER_RADIUS.control,
    backgroundColor: 'rgba(79,140,255,0.1)',
  },
  unsnoozeButton: {
    backgroundColor: 'rgba(247,144,9,0.12)',
    borderWidth: 1,
  },
  snoozeButtonText: {
    fontSize: FONT_SIZE.sm,
    fontFamily: FONT_FAMILY.semiBold,
  },
  snoozedPill: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    alignItems: 'center',
    paddingHorizontal: SPACING.sm,
    paddingVertical: 2,
    borderRadius: BORDER_RADIUS.compact,
    borderWidth: 1,
  },
  snoozedPillText: {
    fontSize: FONT_SIZE.sm,
    fontFamily: FONT_FAMILY.semiBold,
  },
  customDatePicker: {
    gap: SPACING.md,
    paddingTop: SPACING.sm,
  },
});
