import { router, Stack, useLocalSearchParams } from 'expo-router';
import {
  ArrowLeft01Icon,
  Attachment01Icon,
  Clock01Icon,
  Tick02Icon,
} from '@hugeicons/core-free-icons';
import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ServiceLogo } from '@/src/components/ServiceLogo';
import { Button } from '@/src/components/ui/Button';
import { AppIcon } from '@/src/components/ui/AppIcon';
import { formatDate as formatDateUtil } from '@/src/constants/dateFormats';
import { getServiceDomain } from '@/src/constants/services';
import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { useAuth } from '@/src/features/auth/AuthProvider';
import {
  subscriptionsKey,
  useSubscriptionQuery,
} from '@/src/features/subscriptions/subscriptionsHooks';
import { useQueryClient } from '@tanstack/react-query';
import { savePaymentDecision } from '@/src/features/subscriptions/subscriptionsRepo';
import { PaymentLogModal } from '@/src/features/subscriptions/components/PaymentLogModal';
import {
  paymentDay,
  calendarDay,
  type PaymentEdit,
} from '@/src/features/subscriptions/paymentDecisions';
import type { PaymentDecision, Subscription } from '@/src/features/subscriptions/types';
import {
  countScheduledPayments,
  isScheduledCharge,
  priceAt,
  generatePaymentHistory,
  PaymentHistoryEntry,
} from '@/src/features/subscriptions/subscriptionsUtils';
import { newPriceChargeDates } from '@/src/features/subscriptions/priceHistory';
import { formatMoney } from '@/src/utils/formatMoney';
import { useDayKey } from '@/src/hooks/useDayKey';
import { useAttachments } from '@/src/features/attachments/useAttachments';
import { t } from '@/src/i18n';
import { shareOf } from '@/src/features/subscriptions/split';

const Separator = () => <View style={styles.separator} />;

type RouteParams = {
  id: string;
};

export default function PaymentHistoryScreen() {
  const params = useLocalSearchParams<RouteParams>();
  const subscriptionId = params.id;

  const { settings, user } = useAuth();
  const qc = useQueryClient();
  const [editor, setEditor] = useState<{
    item: PaymentHistoryEntry;
    expected: PaymentDecision | null;
    subId: string;
    uid: string;
  } | null>(null);
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  const { data: subscription, isLoading, isError } = useSubscriptionQuery(subscriptionId);
  const logs = subscription?.paymentLogs;
  const { attachments } = useAttachments(subscriptionId);
  const receipts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const a of attachments)
      if (a.chargeDate) counts.set(a.chargeDate, (counts.get(a.chargeDate) ?? 0) + 1);
    return counts;
  }, [attachments]);
  const save = async (edit: PaymentEdit) => {
    if (!editor || !user || editor.uid !== user.uid || editor.subId !== subscriptionId)
      throw new Error(t('history.reopen'));
    try {
      const saved = await savePaymentDecision(user.uid, subscriptionId, edit);
      qc.setQueryData(['subscription', user.uid, subscriptionId], saved);
      qc.setQueryData(['subscription', user.uid, saved.id], saved);
      qc.setQueryData<Subscription[]>(subscriptionsKey(user.uid), (old) =>
        old?.map((s) => (s.id === saved.id || s.id === subscriptionId ? saved : s))
      );
    } catch (e) {
      void qc.invalidateQueries({ queryKey: ['subscription', user.uid, subscriptionId] });
      throw e;
    }
  };

  const formatDate = useCallback(
    (date: Date) => formatDateUtil(date, settings.dateFormat),
    [settings.dateFormat]
  );

  // Generate payment history
  const today = useDayKey();
  const [pageSize, setPageSize] = useState(100);
  const detached = useMemo(
    () =>
      subscription
        ? Object.keys(logs ?? {})
            .map(calendarDay)
            .filter((date) => +date <= today && !isScheduledCharge(subscription, date))
            .map((date) => {
              const price = priceAt(subscription, date);
              return {
                date,
                isPast: true,
                ...price,
                myAmount: price.amount * shareOf(subscription),
              };
            })
        : [],
    [logs, subscription, today]
  );
  const pastCount = subscription
    ? countScheduledPayments(subscription, new Date(today)) + detached.length
    : 0;
  const payments = useMemo(() => {
    if (!subscription) return [];
    return generatePaymentHistory(subscription, {
      futureCount: 12,
      maxPastCount: pageSize,
      now: new Date(today),
    });
  }, [subscription, pageSize, today]);

  // Separate past and future payments for section headers
  const { pastPayments, futurePayments } = useMemo(() => {
    const past = [...payments.filter((p) => p.isPast), ...detached]
      .sort((a, b) => +b.date - +a.date)
      .slice(0, pageSize);
    const future = payments.filter((p) => !p.isPast);
    return { pastPayments: past, futurePayments: future };
  }, [payments, detached, pageSize]);

  // The first payment at each new price, found from the billing schedule
  // (the list above is capped, so it can't be scanned for this).
  const newPriceDates = useMemo(
    () => (subscription ? newPriceChargeDates(subscription, payments) : new Set<number>()),
    [payments, subscription]
  );

  // Combine past and future payments for the FlatList (must be above early returns)
  const combinedPayments = useMemo(
    () => [...pastPayments, ...futurePayments],
    [pastPayments, futurePayments]
  );

  const headerLeft = useCallback(
    () => (
      <Pressable
        onPress={() => router.back()}
        style={[styles.headerButton, { backgroundColor: colors.tertiaryBackground }]}
        testID="paymentHistoryBack"
      >
        <AppIcon icon={ArrowLeft01Icon} color={colors.text} size={22} />
      </Pressable>
    ),
    [colors]
  );

  // Rows show your share of each bill (the bill itself underneath).
  const share = subscription ? shareOf(subscription) : 1;
  const renderPaymentItem = useCallback(
    ({ item }: { item: PaymentHistoryEntry }) => {
      const isPast = item.isPast;
      const log = logs?.[paymentDay(item.date)];
      const receiptCount = receipts.get(paymentDay(item.date)) ?? 0;
      const isNewPrice = newPriceDates.has(item.date.getTime());

      return (
        <Pressable
          disabled={!isPast}
          accessibilityRole={isPast ? 'button' : undefined}
          onPress={() => {
            if (user)
              setEditor({ item, expected: log ?? null, subId: subscriptionId, uid: user.uid });
          }}
          style={[styles.paymentRow, { backgroundColor: colors.card, borderColor: colors.border }]}
        >
          <View style={styles.paymentLeft}>
            <AppIcon
              icon={log?.status === 'paid' ? Tick02Icon : Clock01Icon}
              color={
                log?.status === 'paid'
                  ? colors.positive
                  : isPast
                    ? colors.secondaryText
                    : colors.warning
              }
              size={24}
            />
            <View style={styles.paymentInfo}>
              <Text style={[styles.paymentDate, { color: colors.text }]}>
                {formatDate(item.date)}
              </Text>
              <Text style={[styles.paymentStatus, { color: colors.secondaryText }]}>
                {log?.status === 'paid'
                  ? t('history.paidOn', { date: formatDate(calendarDay(log.paidOn)) })
                  : log?.status === 'skipped'
                    ? t('history.skipped')
                    : isPast
                      ? t('history.estimated')
                      : t('history.upcoming')}
                {isNewPrice && (
                  <Text style={{ color: colors.tint }} testID="paymentNewPrice">
                    {t('history.newPrice')}
                  </Text>
                )}
              </Text>
              {receiptCount > 0 && (
                <View
                  style={styles.receipts}
                  accessibilityLabel={t('history.receipts', { count: receiptCount })}
                  testID={`paymentReceipts_${paymentDay(item.date)}`}
                >
                  <AppIcon icon={Attachment01Icon} size={14} color={colors.secondaryText} />
                  <Text style={[styles.paymentStatus, { color: colors.secondaryText }]}>
                    {receiptCount}
                  </Text>
                </View>
              )}
            </View>
          </View>
          {log?.status === 'skipped' ? (
            <Text
              style={[styles.paymentAmount, { color: isPast ? colors.text : colors.secondaryText }]}
            >
              —
            </Text>
          ) : (
            <View style={styles.paymentAmounts}>
              <Text
                style={[
                  styles.paymentAmount,
                  { color: isPast ? colors.text : colors.secondaryText },
                ]}
              >
                {formatMoney((log?.amount ?? item.amount) * share, log?.currency ?? item.currency)}
              </Text>
              {share !== 1 && (
                <Text style={[styles.paymentStatus, { color: colors.secondaryText }]}>
                  {t('split.fullBill', {
                    amount: formatMoney(log?.amount ?? item.amount, log?.currency ?? item.currency),
                  })}
                </Text>
              )}
            </View>
          )}
        </Pressable>
      );
    },
    [colors, formatDate, newPriceDates, logs, user, subscriptionId, receipts, share]
  );

  const keyExtractor = useCallback((item: PaymentHistoryEntry) => paymentDay(item.date), []);

  const ListHeader = useMemo(() => {
    if (!subscription) return null;
    const decisions = Object.entries(subscription.paymentLogs ?? {}).filter(
      ([due]) => due <= paymentDay(new Date(today))
    );
    const paid = decisions.filter(([, log]) => log.status === 'paid').length;

    return (
      <View style={styles.header}>
        <View style={styles.heroCompact}>
          <ServiceLogo
            serviceName={subscription.serviceName}
            domain={getServiceDomain(subscription.serviceName)}
            size={48}
          />
          <View style={styles.heroText}>
            <Text style={[styles.serviceName, { color: colors.text }]}>
              {subscription.serviceName}
            </Text>
            <Text style={[styles.subtitle, { color: colors.secondaryText }]}>
              {t('history.title')}
            </Text>
          </View>
        </View>

        {/* Summary Stats */}
        <View
          style={[styles.statsRow, { backgroundColor: colors.card, borderColor: colors.border }]}
        >
          <View style={styles.statItem}>
            <Text style={[styles.statValue, { color: colors.text }]}>{pastCount}</Text>
            <Text style={[styles.statLabel, { color: colors.secondaryText }]}>
              {t('history.pastCharges')}
            </Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
          <View style={styles.statItem}>
            <Text style={[styles.statValue, { color: colors.text }]}>{futurePayments.length}</Text>
            <Text style={[styles.statLabel, { color: colors.secondaryText }]}>
              {t('history.upcoming')}
            </Text>
          </View>
        </View>

        {/* Section Header for list */}
        {pastCount > 0 && (
          <Text style={{ color: colors.secondaryText }}>
            {t('history.summary', {
              paid,
              skipped: decisions.length - paid,
              estimated: pastCount - decisions.length,
            })}
          </Text>
        )}
        {payments.length > 0 && (
          <Text style={[styles.sectionHeader, { color: colors.secondaryText }]}>
            {t('history.all')}
          </Text>
        )}
      </View>
    );
  }, [subscription, colors, pastCount, futurePayments.length, payments.length, today]);

  // Loading state
  if (isLoading) {
    return (
      <>
        <Stack.Screen options={{ title: t('history.title'), headerLeft }} />
        <View style={[styles.centered, { backgroundColor: colors.background }]}>
          <ActivityIndicator color={colors.tint} size="large" />
        </View>
      </>
    );
  }

  // Error or not found state
  if (isError || !subscription) {
    return (
      <>
        <Stack.Screen options={{ title: t('history.title'), headerLeft }} />
        <View style={[styles.centered, { backgroundColor: colors.background }]}>
          <Text style={[styles.errorText, { color: colors.text }]}>{t('details.notFound')}</Text>
          <Button title={t('details.goBack')} onPress={() => router.back()} size="sm" />
        </View>
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: t('history.title'), headerLeft }} />

      <FlatList
        data={combinedPayments}
        renderItem={renderPaymentItem}
        keyExtractor={keyExtractor}
        ListHeaderComponent={ListHeader}
        ListFooterComponent={
          pastPayments.length < pastCount ? (
            <Button title={t('history.loadOlder')} onPress={() => setPageSize((n) => n + 100)} />
          ) : null
        }
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        style={[styles.container, { backgroundColor: colors.background }]}
        ItemSeparatorComponent={Separator}
        showsVerticalScrollIndicator={false}
        testID="paymentHistoryList"
      />
      {editor && editor.subId === subscriptionId && editor.uid === user?.uid && (
        <PaymentLogModal
          item={editor.item}
          expected={editor.expected}
          formatDate={formatDate}
          subscriptionId={subscriptionId}
          onSave={save}
          onClose={() => setEditor(null)}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  receipts: { flexDirection: 'row', alignItems: 'center', gap: 4 },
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
  header: {
    gap: SPACING.lg,
    marginBottom: SPACING.lg,
  },
  heroCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  heroText: {
    flex: 1,
  },
  serviceName: {
    fontSize: FONT_SIZE.xl,
    fontFamily: FONT_FAMILY.bold,
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: FONT_SIZE.md,
    fontFamily: FONT_FAMILY.medium,
  },
  statsRow: {
    flexDirection: 'row',
    borderRadius: BORDER_RADIUS.surface,
    borderWidth: 1,
    padding: SPACING.lg,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
    gap: SPACING.xs,
  },
  statValue: {
    fontSize: 28,
    fontFamily: FONT_FAMILY.bold,
    letterSpacing: -0.5,
  },
  statLabel: {
    fontSize: FONT_SIZE.sm,
    fontFamily: FONT_FAMILY.semiBold,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  statDivider: {
    width: 1,
    marginHorizontal: SPACING.lg,
  },
  sectionHeader: {
    fontSize: FONT_SIZE.sm,
    fontFamily: FONT_FAMILY.bold,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: SPACING.sm,
  },
  paymentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: SPACING.lg,
    borderRadius: BORDER_RADIUS.surface,
    borderWidth: 1,
  },
  // Takes what the amount leaves: a long status wraps instead of pushing it out.
  paymentLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  paidBadge: {
    width: 24,
    height: 24,
    borderRadius: BORDER_RADIUS.round,
    alignItems: 'center',
    justifyContent: 'center',
  },
  paymentInfo: {
    flex: 1,
    gap: 2,
  },
  paymentDate: {
    fontSize: FONT_SIZE.md,
    fontFamily: FONT_FAMILY.semiBold,
  },
  paymentStatus: {
    fontSize: FONT_SIZE.sm,
    fontFamily: FONT_FAMILY.medium,
  },
  paymentAmounts: {
    marginLeft: SPACING.md,
    alignItems: 'flex-end',
    gap: 2,
  },
  paymentAmount: {
    fontSize: FONT_SIZE.lg,
    fontFamily: FONT_FAMILY.bold,
  },
  separator: {
    height: SPACING.sm,
  },
});
