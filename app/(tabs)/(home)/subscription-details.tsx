import { router, Stack, useLocalSearchParams } from 'expo-router';
import {
  ArrowLeft01Icon,
  ArrowRight01Icon,
  ArrowUpRightIcon,
  Calendar03Icon,
  CancelCircleIcon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  Delete02Icon,
  DollarCircleIcon,
  GiftIcon,
  HourglassIcon,
  ListViewIcon,
  NoteEditIcon,
  PauseCircleIcon,
  PlayCircle02Icon,
  RepeatIcon,
  UserGroupIcon,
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppColors } from '@/constants/colors';
import { ServiceLogo } from '@/src/components/ServiceLogo';
import { Button } from '@/src/components/ui/Button';
import { AppIcon } from '@/src/components/ui/AppIcon';
import { formatDate as formatDateUtil } from '@/src/constants/dateFormats';
import { getServiceDomain } from '@/src/constants/services';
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

// Settings-style row component
interface SettingRowProps {
  icon: React.ReactNode;
  iconColor: string;
  iconBg: string;
  label: string;
  value?: string;
  onPress?: () => void;
  showChevron?: boolean;
  valueColor?: string;
  colors: ReturnType<typeof useTheme>['colors'];
}

function SettingRow({
  icon,
  iconColor,
  iconBg,
  label,
  value,
  onPress,
  showChevron = false,
  valueColor,
  colors,
}: SettingRowProps) {
  const content = (
    <>
      <View style={[styles.iconContainer, { backgroundColor: iconBg }]}>
        {React.cloneElement(icon as React.ReactElement<{ size?: number; color?: string }>, {
          size: 20,
          color: iconColor,
        })}
      </View>

      <Text style={[styles.rowLabel, { color: colors.text }]} numberOfLines={2}>
        {label}
      </Text>

      <View style={styles.rowRight}>
        {value && (
          <Text
            style={[styles.rowValue, { color: valueColor ?? colors.secondaryText }]}
            numberOfLines={1}
          >
            {value}
          </Text>
        )}
        {showChevron && <AppIcon icon={ArrowRight01Icon} size={20} color={colors.secondaryText} />}
      </View>
    </>
  );

  if (onPress) {
    return (
      <Pressable onPress={onPress} style={styles.row}>
        {content}
      </Pressable>
    );
  }

  return <View style={styles.row}>{content}</View>;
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
      pathname: '/(tabs)/(home)/subscription-editor',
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
      pathname: '/(tabs)/(home)/payment-history',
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
      <Stack.Screen options={{ title: subscription.serviceName, headerLeft }} />

      <ScrollView
        style={[styles.container, { backgroundColor: colors.background }]}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        testID="subscriptionDetailsScreen"
      >
        {/* Hero Section */}
        <View style={styles.hero}>
          <ServiceLogo
            serviceName={subscription.serviceName}
            domain={getServiceDomain(subscription.serviceName)}
            size={80}
          />
          <Text style={[styles.serviceName, { color: colors.text }]}>
            {subscription.serviceName}
          </Text>

          {/* Status Badge */}
          <View style={[styles.statusBadge, { backgroundColor: `${statusColor}20` }]}>
            {isPaused ? (
              <AppIcon icon={PauseCircleIcon} color={statusColor} size={16} />
            ) : (
              <AppIcon icon={PlayCircle02Icon} color={statusColor} size={16} />
            )}
            <Text style={[styles.statusText, { color: statusColor }]}>{statusLabel}</Text>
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
        </View>

        {/* Billing Information Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.secondaryText }]}>
            {t('details.billingSection')}
          </Text>
          <View style={[styles.card, { backgroundColor: colors.card }]}>
            <SettingRow
              colors={colors}
              icon={<AppIcon icon={DollarCircleIcon} />}
              iconColor="#10B981"
              iconBg="#D1FAE5"
              label={t('details.price')}
              value={formatMoney(subscription.amount, subscription.currency)}
            />

            {derivedData.split && (
              <>
                <Divider colors={colors} />
                <SettingRow
                  colors={colors}
                  icon={<AppIcon icon={UserGroupIcon} />}
                  iconColor="#0EA5E9"
                  iconBg="#E0F2FE"
                  label={t('split.detailsLabel', { count: derivedData.split.people })}
                  value={t('split.detailsValue', {
                    share: formatMoney(derivedData.myAmount, subscription.currency),
                    percent: sharePercent(subscription),
                  })}
                />
              </>
            )}

            <Divider colors={colors} />

            <SettingRow
              colors={colors}
              icon={<AppIcon icon={RepeatIcon} />}
              iconColor="#6366F1"
              iconBg="#E0E7FF"
              label={t('details.billingCycle')}
              value={billingCycleLabel}
            />

            <Divider colors={colors} />

            <SettingRow
              colors={colors}
              icon={<AppIcon icon={HourglassIcon} />}
              iconColor="#F59E0B"
              iconBg="#FEF3C7"
              label={activeTrial ? t('details.trialEndsIn') : t('details.dueIn')}
              value={
                derivedData.daysUntil === null
                  ? '—'
                  : derivedData.daysUntil === 0
                    ? t('details.today')
                    : t('details.days', { count: derivedData.daysUntil })
              }
            />

            <Divider colors={colors} />

            <SettingRow
              colors={colors}
              icon={<AppIcon icon={Calendar03Icon} />}
              iconColor="#8B5CF6"
              iconBg="#EDE9FE"
              label={activeTrial ? t('details.firstCharge') : t('details.nextPayment')}
              value={derivedData.nextPayment ? formatDate(derivedData.nextPayment) : '—'}
            />

            {stillUsing?.answer === 'keep' && cancel.kind === 'active' && (
              <>
                <Divider colors={colors} />
                <SettingRow
                  colors={colors}
                  icon={<AppIcon icon={CheckmarkCircle02Icon} />}
                  iconColor="#0EA5E9"
                  iconBg="#E0F2FE"
                  label={t('details.stillUsing')}
                  value={t('details.confirmedOn', { date: formatDate(new Date(stillUsing.at)) })}
                />
              </>
            )}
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

        {/* Statistics Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.secondaryText }]}>
            {t('details.statisticsSection')}
          </Text>
          <View style={[styles.card, { backgroundColor: colors.card }]}>
            <SettingRow
              colors={colors}
              icon={<AppIcon icon={DollarCircleIcon} />}
              iconColor="#059669"
              iconBg="#D1FAE5"
              label={t('details.spent')}
              value={formatMoney(derivedData.totalSpent, subscription.currency)}
            />

            {derivedData.savings > 0 && (
              <>
                <Divider colors={colors} />
                <SettingRow
                  colors={colors}
                  icon={<AppIcon icon={DollarCircleIcon} />}
                  iconColor="#059669"
                  iconBg="#D1FAE5"
                  label={t('details.saved')}
                  value={formatMoney(derivedData.savings, subscription.currency)}
                  valueColor={colors.positive}
                />
              </>
            )}

            <Divider colors={colors} />

            <SettingRow
              colors={colors}
              icon={<AppIcon icon={ListViewIcon} />}
              iconColor="#EC4899"
              iconBg="#FCE7F3"
              label={t('details.payments')}
              value={String(derivedData.paymentCount)}
            />

            <Divider colors={colors} />

            <SettingRow
              colors={colors}
              icon={<AppIcon icon={Clock01Icon} />}
              iconColor="#06B6D4"
              iconBg="#CFFAFE"
              label={t('details.subscribedFor')}
              value={activeTrial ? t('details.onFreeTrial') : derivedData.duration.formatted}
            />

            <Divider colors={colors} />

            <SettingRow
              colors={colors}
              icon={<AppIcon icon={Calendar03Icon} />}
              iconColor="#8B5CF6"
              iconBg="#EDE9FE"
              label={t('details.startDate')}
              value={formatDate(derivedData.startDate)}
            />

            {derivedData.trial?.startedAt && (
              <>
                <Divider colors={colors} />
                <SettingRow
                  colors={colors}
                  icon={<AppIcon icon={GiftIcon} />}
                  iconColor="#7C3AED"
                  iconBg="#EDE9FE"
                  label={t('details.trialStarted')}
                  value={formatDate(derivedData.trial.startedAt)}
                />
              </>
            )}

            {derivedData.trial && !derivedData.trial.active && (
              <>
                <Divider colors={colors} />
                <SettingRow
                  colors={colors}
                  icon={<AppIcon icon={GiftIcon} />}
                  iconColor="#7C3AED"
                  iconBg="#EDE9FE"
                  label={t('details.trialEnded')}
                  value={formatDate(derivedData.trial.endsAt)}
                />
              </>
            )}

            {subscription.endDate && (
              <>
                <Divider colors={colors} />
                <SettingRow
                  colors={colors}
                  icon={<AppIcon icon={Calendar03Icon} />}
                  iconColor="#EF4444"
                  iconBg="#FEE2E2"
                  label={t('details.endDate')}
                  value={formatDate(displayEndDay(subscription)!)}
                />
              </>
            )}

            <Divider colors={colors} />

            <SettingRow
              colors={colors}
              icon={<AppIcon icon={Calendar03Icon} />}
              iconColor="#6366F1"
              iconBg="#E0E7FF"
              label={t('details.lastPayment')}
              value={derivedData.lastPayment ? formatDate(derivedData.lastPayment) : '—'}
            />

            {/* Website (if available) */}
            {websiteUrl && (
              <>
                <Divider colors={colors} />
                <SettingRow
                  colors={colors}
                  icon={<AppIcon icon={ArrowUpRightIcon} />}
                  iconColor="#3B82F6"
                  iconBg="#DBEAFE"
                  label={t('details.website')}
                  value={websiteUrl.replace('https://', '')}
                  valueColor={colors.tint}
                  onPress={handleOpenWebsite}
                  showChevron
                />
              </>
            )}

            {/* See All Payments */}
            <Divider colors={colors} />
            <SettingRow
              colors={colors}
              icon={<AppIcon icon={ListViewIcon} />}
              iconColor="#A855F7"
              iconBg="#F3E8FF"
              label={t('details.seeAllPayments')}
              onPress={handleSeeAllPayments}
              showChevron
            />
          </View>
        </View>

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
                  value={t('details.signInMayBeNeeded')}
                  onPress={() => openLink(help.direct!.url)}
                  showChevron
                />
              ) : help.website ? (
                <SettingRow
                  colors={colors}
                  icon={<AppIcon icon={ArrowUpRightIcon} />}
                  iconColor="#3B82F6"
                  iconBg="#DBEAFE"
                  label={t('details.openSite', { site: help.website.replace(/^https?:\/\//, '') })}
                  value={t('details.accountSubscription')}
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
              {t('details.afterCancelling')}
            </Text>
          </View>
        )}

        {/* Action Buttons */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.secondaryText }]}>
            {t('details.actionsSection')}
          </Text>
          <View style={[styles.card, { backgroundColor: colors.card }]}>
            <SettingRow
              colors={colors}
              icon={<AppIcon icon={NoteEditIcon} />}
              iconColor="#3B82F6"
              iconBg="#DBEAFE"
              label={t('details.edit')}
              onPress={handleEdit}
              showChevron
            />

            {derivedData.cancellable && (
              <>
                <Divider colors={colors} />
                <SettingRow
                  colors={colors}
                  icon={<AppIcon icon={CancelCircleIcon} />}
                  iconColor="#D97706"
                  iconBg="#FEF3C7"
                  label={
                    activeTrial ? t('details.iCancelledTrial') : t('details.iCancelledSubscription')
                  }
                  onPress={handleCancel}
                  showChevron
                />
              </>
            )}
            {cancel.kind === 'cancelled' && (
              <>
                <Divider colors={colors} />
                <SettingRow
                  colors={colors}
                  icon={<AppIcon icon={CancelCircleIcon} />}
                  iconColor="#6B7280"
                  iconBg="#F3F4F6"
                  label={t('details.undoCancellation')}
                  onPress={handleUndoCancel}
                  showChevron
                />
              </>
            )}
            {cancel.kind === 'ended' && subscription.billingCycle !== 'One-Time' && (
              <>
                <Divider colors={colors} />
                <SettingRow
                  colors={colors}
                  icon={<AppIcon icon={PlayCircle02Icon} />}
                  iconColor="#10B981"
                  iconBg="#D1FAE5"
                  label={t('details.resubscribe')}
                  onPress={handleResubscribe}
                  showChevron
                />
              </>
            )}

            <Divider colors={colors} />

            <Pressable
              onPress={handleDelete}
              style={styles.row}
              disabled={deleteMutation.isPending}
            >
              <View style={[styles.iconContainer, { backgroundColor: 'rgba(255,68,56,0.12)' }]}>
                {deleteMutation.isPending ? (
                  <ActivityIndicator size="small" color={AppColors.negative} />
                ) : (
                  <AppIcon icon={Delete02Icon} size={20} color={AppColors.negative} />
                )}
              </View>
              <Text style={[styles.rowLabel, { color: AppColors.negative }]} numberOfLines={1}>
                {t('details.delete')}
              </Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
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
  hero: {
    alignItems: 'center',
    gap: SPACING.md,
    paddingVertical: SPACING.lg,
    marginBottom: SPACING.lg,
  },
  serviceName: {
    fontSize: 24,
    fontFamily: FONT_FAMILY.bold,
    letterSpacing: -0.5,
    textAlign: 'center',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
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
    fontSize: FONT_SIZE.sm,
    fontFamily: FONT_FAMILY.bold,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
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
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.lg,
    paddingHorizontal: SPACING.lg,
  },
  iconContainer: {
    width: 36,
    height: 36,
    borderRadius: BORDER_RADIUS.round,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.md,
  },
  rowLabel: {
    flex: 1,
    fontSize: FONT_SIZE.lg,
    fontFamily: FONT_FAMILY.medium,
  },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: SPACING.sm,
  },
  rowValue: {
    fontSize: FONT_SIZE.lg,
    marginRight: 6,
    maxWidth: 160,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 64,
  },
});
