import { router, Stack, useLocalSearchParams } from 'expo-router';
import {
  ArrowLeft01Icon,
  ArrowUpRightIcon,
  CancelCircleIcon,
  Delete02Icon,
  GiftIcon,
  ListViewIcon,
  PauseCircleIcon,
  PencilEdit01Icon,
  PlayCircle02Icon,
} from '@hugeicons/core-free-icons';
import React, { useCallback, useMemo } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ServiceLogo } from '@/src/components/ServiceLogo';
import { Button } from '@/src/components/ui/Button';
import { CategoryBadge } from '@/src/components/ui/CategoryBadge';
import { InfoRow } from '@/src/components/ui/InfoRow';
import { SplitBadge } from '@/src/components/ui/SplitBadge';
import { StatGrid, StatTile } from '@/src/components/ui/StatTiles';
import { AppIcon } from '@/src/components/ui/AppIcon';
import { ListRow } from '@/src/components/ui/ListRow';
import { formatDate as formatDateUtil } from '@/src/constants/dateFormats';
import { getServiceDomain } from '@/src/constants/services';
import { SkeletonBar, useSkeletonPulse } from '@/src/components/ui/SubscriptionSkeleton';
import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { useAuth } from '@/src/features/auth/AuthProvider';
import {
  cancelNotification,
  scheduleSubscriptionReminder,
} from '@/src/features/notifications/notificationService';
import {
  cancelFields,
  cancellationState,
  canCancel,
  resubscribeFields,
  savingsSinceCancellation,
  undoCancelFields,
} from '@/src/features/subscriptions/cancellation';
import type { Subscription } from '@/src/features/subscriptions/types';
import { cancelHelp } from '@/src/features/subscriptions/cancelHelp';
import { useCustomServices } from '@/src/features/services/useCustomServices';
import { AttachmentsPanel } from '@/src/features/attachments/components/AttachmentsPanel';
import { PriceHistorySection } from '@/src/features/subscriptions/components/PriceHistorySection';
import { undoLastPriceChange } from '@/src/features/subscriptions/priceHistory';
import { useStillUsingAnswer } from '@/src/features/stillUsing/useStillUsing';
import { useDayKey } from '@/src/hooks/useDayKey';
import { useProgressiveRender } from '@/src/hooks/useProgressiveRender';
import {
  useDeleteSubscriptionMutation,
  useSubscriptionQuery,
  useUpsertSubscriptionMutation,
} from '@/src/features/subscriptions/subscriptionsHooks';
import {
  calculateSubscriptionDuration,
  calculateTotalSpent,
  countPaymentsMade,
  formatTrialCountdown,
  getLastPaymentDate,
  getTrialInfo,
  toListItem,
  TRIAL_URGENT_DAYS,
} from '@/src/features/subscriptions/subscriptionsUtils';
import { getBillingCycleLabel } from '@/src/utils/billingCycle';
import { formatMoney } from '@/src/utils/formatMoney';
import { priceWithShare, sharePercent } from '@/src/features/subscriptions/split';
import { displayEndDay, displayStartDay } from '@/src/features/subscriptions/billingCalendar';
import { t } from '@/src/i18n';
import { statusLabel as statusName } from '@/src/i18n/labels';

type RouteParams = {
  id: string;
};

// Settings-style row (layout in ListRow).
interface SettingRowProps {
  icon: React.ReactNode;
  iconColor: string;
  iconBg: string;
  label: string;
  subtitle?: string;
  value?: string;
  onPress?: () => void;
  showChevron?: boolean;
  valueColor?: string;
  colors: ReturnType<typeof useTheme>['colors'];
}

function SettingRow({ colors: _colors, ...row }: SettingRowProps) {
  return <ListRow {...row} />;
}

function Divider({ colors }: { colors: ReturnType<typeof useTheme>['colors'] }) {
  return <View style={[styles.divider, { backgroundColor: colors.border }]} />;
}

export default function SubscriptionDetailsScreen() {
  const params = useLocalSearchParams<RouteParams>();
  const subscriptionId = params.id;

  const { settings } = useAuth();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  const { data: subscription, isLoading, isError } = useSubscriptionQuery(subscriptionId);
  const ready = useProgressiveRender();
  const stillUsing = useStillUsingAnswer(subscriptionId, subscription?.localOriginId);
  const deleteMutation = useDeleteSubscriptionMutation();
  const upsertMutation = useUpsertSubscriptionMutation();
  const { customServices } = useCustomServices();

  const formatDate = useCallback(
    (date: Date) => formatDateUtil(date, settings.dateFormat),
    [settings.dateFormat]
  );

  // Get website URL from service domain or custom service
  const websiteUrl = useMemo(() => {
    if (!subscription) return null;

    // Check built-in services first
    const domain = getServiceDomain(subscription.serviceName);
    if (domain) return `https://${domain}`;

    // Check custom services
    const customService = customServices.find(
      (s) => s.name.toLowerCase() === subscription.serviceName.toLowerCase()
    );
    if (customService?.websiteUrl) return customService.websiteUrl;

    return null;
  }, [subscription, customServices]);

  // Calculate derived data
  // Recompute date-derived values (trial countdown, "due in") on a new day,
  // even if this screen stays mounted and the subscription is unchanged.
  const dayKey = useDayKey();
  const derivedData = useMemo(() => {
    if (!subscription) return null;

    const now = new Date();
    const startDate = displayStartDay(subscription) ?? new Date(subscription.createdAt);

    const item = toListItem(subscription, now);
    const showNext = item.hasUpcomingCharge && item.billingCycle !== 'One-Time';
    const nextPayment = showNext ? new Date(item.nextBillingDateISO) : null;
    const daysUntil = showNext ? item.nextBillingInDays : null;
    const totalSpent = calculateTotalSpent(subscription, now);
    const paymentCount = countPaymentsMade(subscription, now);
    const duration = calculateSubscriptionDuration(subscription, now);
    const lastPayment = getLastPaymentDate(subscription, now);
    const trial = getTrialInfo(subscription, now);
    const cancel = cancellationState(subscription, now);
    const savings = savingsSinceCancellation(subscription, now);
    const cancellable = canCancel(subscription, now);

    return {
      split: item.split,
      myAmount: item.myAmount,
      trial,
      cancel,
      savings,
      cancellable,
      nextPayment,
      daysUntil,
      totalSpent,
      paymentCount,
      duration,
      lastPayment,
      startDate,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- dayKey invalidates `now`
  }, [subscription, dayKey]);

  const handleEdit = useCallback(() => {
    router.push({
      pathname: '/subscription-editor',
      params: { id: subscriptionId },
    });
  }, [subscriptionId]);

  const handleDelete = useCallback(() => {
    if (!subscription) return;

    Alert.alert(
      t('details.deleteTitle'),
      t('details.deleteBody', { name: subscription.serviceName }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
          style: 'destructive',
          onPress: async () => {
            try {
              // Cancel any scheduled notification first
              if (subscription.notificationId) {
                try {
                  await cancelNotification(subscription.notificationId);
                } catch (cancelError) {
                  console.log(
                    '[subscription-details] failed to cancel notification on delete',
                    cancelError
                  );
                }
              }
              await deleteMutation.mutateAsync(subscription.id);
              router.back();
            } catch (e) {
              console.log('[subscription-details] delete failed', e);
              const msg = e instanceof Error ? e.message : t('common.unknownError');
              Alert.alert(t('details.couldntDelete'), msg);
            }
          },
        },
      ]
    );
  }, [subscription, deleteMutation]);

  /** Save the subscription and (re)schedule its reminder if it still has one. */
  const saveWithReminder = useCallback(
    async (next: Subscription) => {
      let notificationId: string | null = null;
      if (next.reminderDays && next.reminderDays > 0 && next.status === 'Active') {
        notificationId = await scheduleSubscriptionReminder(
          next,
          next.reminderDays,
          next.reminderHour ?? 12
        );
      }
      try {
        await upsertMutation.mutateAsync({ ...next, notificationId, snoozedUntil: null });
      } catch (error) {
        if (notificationId) await cancelNotification(notificationId);
        throw error;
      }
    },
    [upsertMutation]
  );

  /**
   * "I cancelled": access runs to the end of the period already paid for;
   * no further charges are counted and the reminder is turned off. Works
   * for trials too (ends before the first charge, so nothing is paid).
   */
  const handleCancel = useCallback(() => {
    if (!subscription || !derivedData) return;
    const fields = cancelFields(subscription);
    const until = formatDate(new Date(fields.endDate));
    const body = t('details.cancelBody', { until, name: subscription.serviceName });
    Alert.alert(
      derivedData.trial?.active ? t('details.cancelTrialTitle') : t('details.cancelTitle'),
      derivedData.daysUntil === 0 ? `${body} ${t('details.cancelTodayNote')}` : body,
      [
        { text: t('details.notYet'), style: 'cancel' },
        {
          text: t('details.iCancelledIt'),
          onPress: async () => {
            try {
              await upsertMutation.mutateAsync({
                ...subscription,
                ...fields,
                notificationId: null,
                snoozedUntil: null,
              });
              // Keep the existing reminder live if saving the cancellation fails.
              if (subscription.notificationId) {
                await cancelNotification(subscription.notificationId);
              }
            } catch (e) {
              console.log('[subscription-details] cancel failed', e);
              const msg = e instanceof Error ? e.message : t('common.unknownError');
              Alert.alert(t('details.couldntUpdate'), msg);
            }
          },
        },
      ]
    );
  }, [derivedData, formatDate, subscription, upsertMutation]);

  const handleUndoCancel = useCallback(async () => {
    if (!subscription) return;
    try {
      await saveWithReminder({ ...subscription, ...undoCancelFields(subscription) });
    } catch (e) {
      const msg = e instanceof Error ? e.message : t('common.unknownError');
      Alert.alert(t('details.couldntUpdate'), msg);
    }
  }, [saveWithReminder, subscription]);

  const handleResubscribe = useCallback(async () => {
    if (!subscription) return;
    try {
      await saveWithReminder({ ...subscription, ...resubscribeFields(subscription) });
    } catch (e) {
      const msg = e instanceof Error ? e.message : t('common.unknownError');
      Alert.alert(t('details.couldntUpdate'), msg);
    }
  }, [saveWithReminder, subscription]);

  /** Restore the previous price: past payments since the change revert to it. */
  const handleUndoPriceChange = useCallback(() => {
    if (!subscription) return;
    const undone = undoLastPriceChange(subscription);
    if (!undone) return;
    const restored = formatMoney(undone.amount, undone.currency);
    Alert.alert(t('details.undoPriceTitle'), t('details.undoPriceBody', { price: restored }), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.undo'),
        onPress: async () => {
          try {
            await upsertMutation.mutateAsync({ ...subscription, ...undone });
          } catch (e) {
            console.log('[subscription-details] undo price change failed', e);
            const msg = e instanceof Error ? e.message : t('common.unknownError');
            Alert.alert(t('details.couldntUpdate'), msg);
          }
        },
      },
    ]);
  }, [subscription, upsertMutation]);

  const handleSeeAllPayments = useCallback(() => {
    router.push({
      pathname: '/payment-history',
      params: { id: subscriptionId },
    });
  }, [subscriptionId]);

  const handleOpenWebsite = useCallback(() => {
    if (websiteUrl) {
      Linking.openURL(websiteUrl).catch((err) => {
        console.log('[subscription-details] failed to open URL', err);
        Alert.alert(t('common.error'), t('details.couldntOpenWebsite'));
      });
    }
  }, [websiteUrl]);

  const headerLeft = useCallback(
    () => (
      <Pressable
        onPress={() => router.back()}
        style={[styles.headerButton, { backgroundColor: colors.tertiaryBackground }]}
        testID="subscriptionDetailsBack"
      >
        <AppIcon icon={ArrowLeft01Icon} color={colors.text} size={22} />
      </Pressable>
    ),
    [colors]
  );

  // Edit and Delete sit in the header, always in reach without scrolling.
  const headerRight = useCallback(
    () => (
      <View style={styles.headerActions}>
        <Pressable
          onPress={handleEdit}
          style={[styles.headerButton, { backgroundColor: colors.tertiaryBackground }]}
          accessibilityRole="button"
          accessibilityLabel={t('details.edit')}
          testID="detailsEdit"
        >
          <AppIcon icon={PencilEdit01Icon} color={colors.text} size={20} />
        </Pressable>
        <Pressable
          onPress={handleDelete}
          disabled={deleteMutation.isPending}
          style={[styles.headerButton, { backgroundColor: colors.tertiaryBackground }]}
          accessibilityRole="button"
          accessibilityLabel={t('details.delete')}
          accessibilityState={{ busy: deleteMutation.isPending }}
          testID="detailsDelete"
        >
          {deleteMutation.isPending ? (
            <ActivityIndicator color={colors.negative} size="small" />
          ) : (
            <AppIcon icon={Delete02Icon} color={colors.negative} size={20} />
          )}
        </Pressable>
      </View>
    ),
    [colors, handleEdit, handleDelete, deleteMutation.isPending]
  );

  // Loading state
  if (isLoading) {
    return (
      <>
        <Stack.Screen options={{ title: t('details.title'), headerLeft }} />
        <View style={[styles.centered, { backgroundColor: colors.background }]}>
          <ActivityIndicator color={colors.tint} size="large" />
        </View>
      </>
    );
  }

  // Error or not found state
  if (isError || !subscription || !derivedData) {
    return (
      <>
        <Stack.Screen options={{ title: t('details.title'), headerLeft }} />
        <View style={[styles.centered, { backgroundColor: colors.background }]}>
          <Text style={[styles.errorText, { color: colors.text }]}>{t('details.notFound')}</Text>
          <Button title={t('details.goBack')} onPress={() => router.back()} size="sm" />
        </View>
      </>
    );
  }

  const isPaused = subscription.status === 'Paused';
  const { cancel } = derivedData;
  const help = cancelHelp(subscription.serviceName, {
    platform: Platform.OS,
    customWebsite: customServices.find(
      (s) => s.name.toLowerCase() === subscription.serviceName.toLowerCase()
    )?.websiteUrl,
  });
  const openLink = (url: string) =>
    Linking.openURL(url).catch(() => Alert.alert(t('common.error'), t('details.couldntOpenLink')));
  const statusLabel =
    cancel.kind === 'cancelled'
      ? t('details.cancelled')
      : cancel.kind === 'ended'
        ? t('details.ended')
        : statusName(subscription.status);
  const statusColor =
    cancel.kind === 'ended'
      ? colors.secondaryText
      : isPaused || cancel.kind === 'cancelled'
        ? colors.warning
        : colors.positive;
  const activeTrial =
    derivedData.trial?.active && !isPaused && cancel.kind === 'active' ? derivedData.trial : null;
  const trialAccent =
    activeTrial && activeTrial.daysLeft <= TRIAL_URGENT_DAYS ? colors.warning : colors.primary;

  const billingCycleLabel = getBillingCycleLabel(subscription.billingCycle);

  return (
    <>
      <Stack.Screen options={{ title: subscription.serviceName, headerLeft, headerRight }} />

      <ScrollView
        style={[styles.container, { backgroundColor: colors.background }]}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        testID="subscriptionDetailsScreen"
      >
        {/* Hero: what it costs and when */}
        <View
          style={[styles.heroCard, { backgroundColor: colors.card }]}
          testID="subscriptionDetailsHero"
        >
          <View style={styles.heroTop}>
            <ServiceLogo
              serviceName={subscription.serviceName}
              domain={getServiceDomain(subscription.serviceName)}
              size={56}
            />
            <View style={styles.heroTitle}>
              <Text style={[styles.serviceName, { color: colors.text }]} numberOfLines={2}>
                {subscription.serviceName}
              </Text>
              <View style={styles.heroMeta}>
                <CategoryBadge category={subscription.category} size="sm" />
                <View
                  style={[styles.statusBadge, { backgroundColor: `${statusColor}20` }]}
                  testID="subscriptionDetailsStatus"
                >
                  <AppIcon
                    icon={isPaused ? PauseCircleIcon : PlayCircle02Icon}
                    color={statusColor}
                    size={14}
                  />
                  <Text style={[styles.statusText, { color: statusColor }]}>{statusLabel}</Text>
                </View>
                {derivedData.split && <SplitBadge people={derivedData.split.people} />}
              </View>
            </View>
          </View>

          <View style={styles.priceBlock}>
            <View style={styles.priceLine}>
              <Text
                style={[styles.price, { color: colors.text }]}
                testID="subscriptionDetailsPrice"
              >
                {formatMoney(derivedData.myAmount, subscription.currency)}
              </Text>
              <Text style={[styles.priceCycle, { color: colors.secondaryText }]}>
                {billingCycleLabel}
              </Text>
            </View>
            {derivedData.split && (
              <Text style={[styles.heroLine, { color: colors.secondaryText }]}>
                {t('details.splitOf', {
                  total: formatMoney(subscription.amount, subscription.currency),
                  count: derivedData.split.people,
                })}
              </Text>
            )}
            {derivedData.nextPayment && derivedData.daysUntil !== null && (
              <Text
                style={[styles.heroLine, { color: colors.text }]}
                testID="subscriptionDetailsNext"
              >
                {t(activeTrial ? 'details.firstChargeLine' : 'details.nextPaymentLine', {
                  date: formatDate(derivedData.nextPayment),
                  when:
                    derivedData.daysUntil <= 0
                      ? t('details.whenToday')
                      : t('details.whenInDays', { count: derivedData.daysUntil }),
                })}
              </Text>
            )}
          </View>

          {cancel.kind !== 'active' && (
            <View
              style={[
                styles.trialBanner,
                { backgroundColor: `${statusColor}14`, borderColor: statusColor },
              ]}
              testID="subscriptionDetailsCancelBanner"
            >
              <AppIcon icon={CancelCircleIcon} color={statusColor} size={20} />
              <View style={styles.trialBannerText}>
                <Text style={[styles.trialBannerTitle, { color: statusColor }]}>
                  {cancel.kind === 'cancelled'
                    ? t('details.accessUntil', { date: formatDate(cancel.accessUntil) })
                    : t('details.endedOn', { date: formatDate(cancel.endedOn) })}
                </Text>
                <Text style={[styles.trialBannerBody, { color: colors.text }]}>
                  {cancel.kind === 'cancelled'
                    ? t('details.noFurtherCharges')
                    : t('details.noLongerCharged')}
                </Text>
              </View>
            </View>
          )}

          {activeTrial && (
            <View
              style={[
                styles.trialBanner,
                { backgroundColor: `${trialAccent}14`, borderColor: trialAccent },
              ]}
              testID="subscriptionDetailsTrialBanner"
            >
              <AppIcon icon={GiftIcon} color={trialAccent} size={20} />
              <View style={styles.trialBannerText}>
                <Text style={[styles.trialBannerTitle, { color: trialAccent }]}>
                  {formatTrialCountdown(activeTrial.daysLeft)}
                  {activeTrial.dayNumber && activeTrial.totalDays
                    ? t('details.trialDay', {
                        day: activeTrial.dayNumber,
                        total: activeTrial.totalDays,
                      })
                    : ''}
                </Text>
                <Text style={[styles.trialBannerBody, { color: colors.text }]}>
                  {t('details.firstChargeOn', {
                    price: priceWithShare(
                      subscription.amount,
                      derivedData.myAmount,
                      subscription.currency
                    ),
                    date: formatDate(activeTrial.endsAt),
                  })}
                </Text>
              </View>
            </View>
          )}

          {/* Saying you cancelled is what saves money, and "Still using?" sends
              people here for it: right under the price, not in a menu. */}
          {derivedData.cancellable && (
            <Button
              variant="secondary"
              title={
                activeTrial ? t('details.iCancelledTrial') : t('details.iCancelledSubscription')
              }
              onPress={handleCancel}
              testID="detailsCancel"
            />
          )}
          {cancel.kind === 'cancelled' && (
            <Button
              variant="secondary"
              title={t('details.undoCancellation')}
              onPress={handleUndoCancel}
              testID="detailsUndoCancel"
            />
          )}
          {cancel.kind === 'ended' && subscription.billingCycle !== 'One-Time' && (
            <Button
              variant="secondary"
              title={t('details.resubscribe')}
              onPress={handleResubscribe}
              testID="detailsResubscribe"
            />
          )}
        </View>

        {/* The rest waits a tick so the screen starts sliding in at once. */}
        {!ready ? (
          <DetailsPlaceholder />
        ) : (
          <>
            {/* At a glance: figures as tiles, value over label */}
            <View style={styles.section}>
              <StatGrid>
                <StatTile
                  value={formatMoney(derivedData.totalSpent, subscription.currency)}
                  label={t('details.spent')}
                  testID="detailsTileSpent"
                />
                <StatTile
                  value={String(derivedData.paymentCount)}
                  label={t('details.payments')}
                  testID="detailsTilePayments"
                />
                <StatTile
                  value={activeTrial ? t('details.onFreeTrial') : derivedData.duration.short}
                  label={t('details.subscribedTile')}
                  testID="detailsTileSubscribed"
                />
                <StatTile
                  value={derivedData.lastPayment ? formatDate(derivedData.lastPayment) : '—'}
                  label={t('details.lastPayment')}
                  testID="detailsTileLastPayment"
                />
                {derivedData.savings > 0 && (
                  <StatTile
                    value={formatMoney(derivedData.savings, subscription.currency)}
                    label={t('details.saved')}
                    valueColor={colors.positive}
                    testID="detailsTileSaved"
                  />
                )}
              </StatGrid>
              <Text style={[styles.cancelNote, { color: colors.secondaryText }]}>
                {t('details.includesEstimates')}
              </Text>
              <View style={[styles.card, styles.cardGap, { backgroundColor: colors.card }]}>
                <ListRow
                  icon={<AppIcon icon={ListViewIcon} />}
                  iconColor="#A855F7"
                  iconBg="#F3E8FF"
                  label={t('details.paymentHistory')}
                  onPress={handleSeeAllPayments}
                  showChevron
                  testID="detailsPaymentHistory"
                />
              </View>
            </View>

            {/* Details: plain facts, no decorative icons */}
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.secondaryText }]}>
                {t('details.detailsSection')}
              </Text>
              <View style={[styles.card, { backgroundColor: colors.card }]}>
                {[
                  <InfoRow
                    key="start"
                    label={t('details.startDate')}
                    value={formatDate(derivedData.startDate)}
                  />,
                  derivedData.trial?.startedAt && (
                    <InfoRow
                      key="trialStart"
                      label={t('details.trialStarted')}
                      value={formatDate(derivedData.trial.startedAt)}
                    />
                  ),
                  derivedData.trial && !derivedData.trial.active && (
                    <InfoRow
                      key="trialEnd"
                      label={t('details.trialEnded')}
                      value={formatDate(derivedData.trial.endsAt)}
                    />
                  ),
                  subscription.endDate && (
                    <InfoRow
                      key="end"
                      label={t('details.endDate')}
                      value={formatDate(displayEndDay(subscription)!)}
                    />
                  ),
                  derivedData.split && (
                    <InfoRow
                      key="split"
                      label={t('split.detailsLabel', { count: derivedData.split.people })}
                      value={t('split.detailsValue', {
                        share: formatMoney(derivedData.myAmount, subscription.currency),
                        percent: sharePercent(subscription),
                      })}
                    />
                  ),
                  stillUsing?.answer === 'keep' && cancel.kind === 'active' && (
                    <InfoRow
                      key="stillUsing"
                      label={t('details.stillUsing')}
                      value={t('details.confirmedOn', {
                        date: formatDate(new Date(stillUsing.at)),
                      })}
                    />
                  ),
                  websiteUrl && (
                    <InfoRow
                      key="website"
                      label={t('details.website')}
                      value={websiteUrl.replace(/^https?:\/\//, '')}
                      onPress={handleOpenWebsite}
                      testID="detailsWebsite"
                    />
                  ),
                ]
                  .filter(Boolean)
                  .map((row, i) => (
                    <React.Fragment key={i}>
                      {i > 0 && (
                        <View style={[styles.infoDivider, { backgroundColor: colors.border }]} />
                      )}
                      {row}
                    </React.Fragment>
                  ))}
              </View>
            </View>

            {/* Price History (only once the price has changed) */}
            {subscription.priceHistory?.length ? (
              <View style={styles.section}>
                <Text style={[styles.sectionTitle, { color: colors.secondaryText }]}>
                  {t('details.priceHistorySection')}
                </Text>
                <PriceHistorySection
                  subscription={subscription}
                  formatDate={formatDate}
                  onUndo={handleUndoPriceChange}
                />
              </View>
            ) : null}

            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.secondaryText }]}>
                {t('details.receiptsSection')}
              </Text>
              <AttachmentsPanel subscriptionId={subscription.id} formatDay={formatDate} />
            </View>

            {/* How to cancel (active recurring subscriptions) */}
            {cancel.kind === 'active' && subscription.billingCycle !== 'One-Time' && (
              <View style={styles.section}>
                <Text style={[styles.sectionTitle, { color: colors.secondaryText }]}>
                  {t('details.howToCancelSection')}
                </Text>
                <View style={[styles.card, { backgroundColor: colors.card }]}>
                  {help.direct ? (
                    <SettingRow
                      colors={colors}
                      icon={<AppIcon icon={ArrowUpRightIcon} />}
                      iconColor="#DC2626"
                      iconBg="#FEE2E2"
                      label={help.direct.label}
                      subtitle={t('details.signInMayBeNeeded')}
                      onPress={() => openLink(help.direct!.url)}
                      showChevron
                    />
                  ) : help.website ? (
                    <SettingRow
                      colors={colors}
                      icon={<AppIcon icon={ArrowUpRightIcon} />}
                      iconColor="#3B82F6"
                      iconBg="#DBEAFE"
                      label={t('details.openSite', {
                        site: help.website.replace(/^https?:\/\//, ''),
                      })}
                      subtitle={t('details.accountSubscription')}
                      onPress={() => openLink(help.website!)}
                      showChevron
                    />
                  ) : null}
                  {help.stores.map((store, i) => (
                    <React.Fragment key={store.url}>
                      {(i > 0 || help.direct || help.website) && <Divider colors={colors} />}
                      <SettingRow
                        colors={colors}
                        icon={<AppIcon icon={ArrowUpRightIcon} />}
                        iconColor="#6B7280"
                        iconBg="#F3F4F6"
                        label={store.label}
                        onPress={() => openLink(store.url)}
                        showChevron
                      />
                    </React.Fragment>
                  ))}
                </View>
                <Text style={[styles.cancelNote, { color: colors.secondaryText }]}>
                  {/* Names the button as it reads: it's in the price card at the top. */}
                  {t('details.afterCancelling', {
                    button: activeTrial
                      ? t('details.iCancelledTrial')
                      : t('details.iCancelledSubscription'),
                  })}
                </Text>
              </View>
            )}
          </>
        )}
      </ScrollView>
    </>
  );
}

/** Shaped like the figures tiles and the details card under the price card. */
function DetailsPlaceholder() {
  const { colors } = useTheme();
  const pulse = useSkeletonPulse();
  return (
    <Animated.View
      style={pulse}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={t('common.loading')}
      testID="detailsLoading"
    >
      <View style={[styles.section, styles.placeholderTiles]}>
        {[0, 1, 2, 3].map((i) => (
          <View key={i} style={[styles.placeholderTile, { backgroundColor: colors.card }]}>
            <SkeletonBar width="55%" height={18} />
            <SkeletonBar width="40%" height={12} />
          </View>
        ))}
      </View>
      <View style={[styles.section, styles.placeholderCard, { backgroundColor: colors.card }]}>
        <SkeletonBar width="35%" height={14} />
        <SkeletonBar width="80%" height={14} />
        <SkeletonBar width="60%" height={14} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  placeholderTiles: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.md },
  placeholderTile: {
    flexGrow: 1,
    flexBasis: '40%',
    minHeight: 84,
    borderRadius: BORDER_RADIUS.surface,
    paddingHorizontal: SPACING.lg,
    justifyContent: 'center',
    gap: SPACING.sm,
  },
  placeholderCard: {
    borderRadius: BORDER_RADIUS.surface,
    padding: SPACING.lg,
    gap: SPACING.lg,
  },
  container: {
    flex: 1,
  },
  content: {
    padding: SPACING.xl,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.lg,
  },
  headerButton: {
    width: 40,
    height: 40,
    borderRadius: BORDER_RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: {
    fontSize: FONT_SIZE.lg,
    fontFamily: FONT_FAMILY.semiBold,
  },
  heroCard: {
    borderRadius: BORDER_RADIUS.surface,
    padding: SPACING.lg,
    gap: SPACING.lg,
    marginBottom: SPACING.xl,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  heroTitle: {
    flex: 1,
    gap: SPACING.xs,
  },
  heroMeta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  priceBlock: {
    gap: 2,
  },
  priceLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    columnGap: SPACING.sm,
  },
  price: {
    fontSize: 32,
    fontFamily: FONT_FAMILY.bold,
    letterSpacing: -0.8,
  },
  priceCycle: {
    fontSize: FONT_SIZE.lg,
    fontFamily: FONT_FAMILY.medium,
  },
  heroLine: {
    fontSize: FONT_SIZE.md,
    fontFamily: FONT_FAMILY.medium,
  },
  headerActions: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  cardGap: {
    marginTop: SPACING.md,
  },
  infoDivider: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: SPACING.lg,
  },
  serviceName: {
    fontSize: 22,
    fontFamily: FONT_FAMILY.bold,
    letterSpacing: -0.4,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 2,
    borderRadius: BORDER_RADIUS.compact,
  },
  trialBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'stretch',
    gap: SPACING.md,
    marginTop: SPACING.sm,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderRadius: BORDER_RADIUS.surface,
    borderWidth: 1,
  },
  trialBannerText: {
    flex: 1,
    gap: 2,
  },
  trialBannerTitle: {
    fontSize: FONT_SIZE.md,
    fontFamily: FONT_FAMILY.bold,
  },
  trialBannerBody: {
    fontSize: FONT_SIZE.md,
    fontFamily: FONT_FAMILY.medium,
  },
  cancelNote: {
    fontSize: FONT_SIZE.sm,
    marginTop: SPACING.sm,
    marginLeft: SPACING.xs,
  },
  statusText: {
    fontSize: FONT_SIZE.xs,
    fontFamily: FONT_FAMILY.bold,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  section: {
    marginBottom: SPACING.xl,
  },
  sectionTitle: {
    fontSize: FONT_SIZE.md,
    fontFamily: FONT_FAMILY.semiBold,
    marginLeft: SPACING.xs,
    marginBottom: SPACING.sm,
    letterSpacing: 0.5,
  },
  card: {
    borderRadius: BORDER_RADIUS.surface,
    overflow: 'hidden',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 64,
  },
});
