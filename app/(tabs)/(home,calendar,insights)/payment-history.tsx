import { router, Stack, useLocalSearchParams } from 'expo-router';
import {
  ArrowDown01Icon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  Attachment01Icon,
  Clock01Icon,
  Tick02Icon,
} from '@hugeicons/core-free-icons';
import { FlashList } from '@shopify/flash-list';
import React, { useCallback, useDeferredValue, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ServiceLogo } from '@/src/components/ServiceLogo';
import { Button } from '@/src/components/ui/Button';
import { AppIcon } from '@/src/components/ui/AppIcon';
import { SegmentedControl } from '@/src/components/ui/SegmentedControl';
import { StatGrid, StatTile } from '@/src/components/ui/StatTiles';
import { SkeletonBar, useSkeletonPulse } from '@/src/components/ui/SubscriptionSkeleton';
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
  calculateTotalSpent,
  isScheduledCharge,
  priceAt,
  generatePaymentHistory,
  PaymentHistoryEntry,
} from '@/src/features/subscriptions/subscriptionsUtils';
import {
  PAYMENT_FILTERS,
  paymentYears,
  type PaymentFilter,
  type PaymentYear,
} from '@/src/features/subscriptions/paymentHistoryView';
import { newPriceChargeDates } from '@/src/features/subscriptions/priceHistory';
import { formatMoney } from '@/src/utils/formatMoney';
import { useDayKey } from '@/src/hooks/useDayKey';
import { useProgressiveRender } from '@/src/hooks/useProgressiveRender';
import { useAttachments } from '@/src/features/attachments/useAttachments';
import { t } from '@/src/i18n';
import { shareOf } from '@/src/features/subscriptions/split';

type RouteParams = {
  id: string;
  /** Opens past charges narrowed to this, e.g. from an Insights highlight. */
  filter?: PaymentFilter;
};

type Tab = 'past' | 'upcoming';
/** The Past list: each year's heading, then its charges while it's open. */
type PastItem =
  | { kind: 'year'; year: PaymentYear }
  | { kind: 'charge'; entry: PaymentHistoryEntry };

const FILTER_LABELS: Record<PaymentFilter, () => string> = {
  all: () => t('history.filterAll'),
  toConfirm: () => t('history.filterToConfirm'),
  paid: () => t('history.filterPaid'),
  skipped: () => t('history.filterSkipped'),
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
  const payments = useMemo(() => {
    if (!subscription) return [];
    return generatePaymentHistory(subscription, {
      futureCount: 12,
      // Every past charge: years start folded, so a long history stays short.
      maxPastCount: Infinity,
      now: new Date(today),
    });
  }, [subscription, today]);

  // Separate past and future payments for section headers
  const { pastPayments, futurePayments } = useMemo(() => {
    const past = [...payments.filter((p) => p.isPast), ...detached].sort(
      (a, b) => +b.date - +a.date
    );
    const future = payments.filter((p) => !p.isPast);
    return { pastPayments: past, futurePayments: future };
  }, [payments, detached]);

  // The first payment at each new price, found from the billing schedule
  // (the list above is capped, so it can't be scanned for this).
  const newPriceDates = useMemo(
    () => (subscription ? newPriceChargeDates(subscription, payments) : new Set<number>()),
    [payments, subscription]
  );

  // Your share of each bill, as the rows show it (the bill itself underneath).
  const share = subscription ? shareOf(subscription) : 1;
  const currency = subscription?.currency ?? 'USD';

  // Past opens first, unless nothing has been charged yet.
  const [pickedTab, setTab] = useState<Tab | null>(null);
  const tab: Tab = pickedTab ?? (pastPayments.length ? 'past' : 'upcoming');
  const [pickedFilter, setFilter] = useState<PaymentFilter>(() =>
    params.filter && PAYMENT_FILTERS.includes(params.filter) ? params.filter : 'all'
  );
  const { years, counts } = useMemo(
    () => paymentYears(pastPayments, logs, pickedFilter, share, currency),
    [pastPayments, logs, pickedFilter, share, currency]
  );
  // Logging the last charge to confirm empties that filter: show them all again.
  const filter = counts[pickedFilter] ? pickedFilter : 'all';
  const shownYears = useMemo(
    () =>
      filter === pickedFilter
        ? years
        : paymentYears(pastPayments, logs, 'all', share, currency).years,
    [filter, pickedFilter, years, pastPayments, logs, share, currency]
  );

  // The newest year starts open, the rest folded; a tap flips one.
  const [flipped, setFlipped] = useState<ReadonlySet<number>>(new Set());
  const newestYear = shownYears[0]?.year;
  const isOpen = useCallback(
    (year: number) => (year === newestYear) !== flipped.has(year),
    [newestYear, flipped]
  );
  const flip = useCallback(
    (year: number) =>
      setFlipped((old) => {
        const next = new Set(old);
        if (!next.delete(year)) next.add(year);
        return next;
      }),
    []
  );

  const pastItems = useMemo(
    () =>
      shownYears.flatMap((year): PastItem[] => [
        { kind: 'year', year },
        ...(isOpen(year.year)
          ? year.entries.map((entry): PastItem => ({ kind: 'charge', entry }))
          : []),
      ]),
    [shownYears, isOpen]
  );
  // Year headings stay pinned at the top while their charges scroll under them.
  const stickyYears = useMemo(
    () => pastItems.flatMap((item, i) => (item.kind === 'year' ? [i] : [])),
    [pastItems]
  );

  // The tab lights up at once; its list follows. Each list is built the first
  // time it's shown and then kept (hidden while the other is shown), so
  // switching back doesn't rebuild every row and keeps where you'd scrolled.
  // The first list also waits a tick, so the screen starts sliding in at once
  // (see useProgressiveRender): the top shows straight away, rows follow.
  const shownTab = useDeferredValue(tab);
  const ready = useProgressiveRender();
  const [built, setBuilt] = useState<ReadonlySet<Tab>>(new Set());
  if (subscription && ready && !built.has(shownTab)) setBuilt(new Set(built).add(shownTab));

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

  const renderRow = useCallback(
    (item: PaymentHistoryEntry) => {
      const isPast = item.isPast;
      const log = logs?.[paymentDay(item.date)];
      const receiptCount = receipts.get(paymentDay(item.date)) ?? 0;
      const isNewPrice = newPriceDates.has(item.date.getTime());

      return (
        <Pressable
          disabled={!isPast}
          accessibilityRole={isPast ? 'button' : undefined}
          testID={`payment_${paymentDay(item.date)}`}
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

  const renderYear = useCallback(
    (year: PaymentYear) => {
      const open = isOpen(year.year);
      return (
        <Pressable
          onPress={() => flip(year.year)}
          style={[styles.yearHeader, { backgroundColor: colors.background }]}
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          testID={`paymentYear_${year.year}`}
        >
          <Text style={[styles.yearTitle, { color: colors.text }]}>{year.year}</Text>
          <Text style={[styles.yearSummary, { color: colors.secondaryText }]}>
            {t('history.yearSummary', {
              count: year.count,
              total: formatMoney(year.total, currency),
            })}
          </Text>
          <AppIcon
            icon={open ? ArrowDown01Icon : ArrowRight01Icon}
            color={colors.secondaryText}
            size={18}
          />
        </Pressable>
      );
    },
    [isOpen, flip, colors, currency]
  );

  const renderPast = useCallback(
    ({ item }: { item: PastItem }) =>
      item.kind === 'year' ? (
        <View style={[styles.item, { backgroundColor: colors.background }]}>
          {renderYear(item.year)}
        </View>
      ) : (
        <View style={[styles.item, styles.rowGap]}>{renderRow(item.entry)}</View>
      ),
    [renderYear, renderRow, colors]
  );
  const renderUpcoming = useCallback(
    ({ item }: { item: PaymentHistoryEntry }) => (
      <View style={[styles.item, styles.rowGap]}>{renderRow(item)}</View>
    ),
    [renderRow]
  );

  const totalSoFar = useMemo(
    () => (subscription ? calculateTotalSpent(subscription, new Date(today)) : 0),
    [subscription, today]
  );

  // What both tabs show above their list: who, how much so far, and the tabs.
  const top = useMemo(() => {
    if (!subscription) return null;
    const first = pastPayments.at(-1);
    return (
      <>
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

        {first && (
          <StatGrid>
            <StatTile
              value={formatMoney(totalSoFar, currency)}
              label={t('history.totalSoFar')}
              testID="paymentHistoryTotal"
            />
            <StatTile
              value={formatDate(first.date)}
              label={t('history.since')}
              testID="paymentHistorySince"
            />
          </StatGrid>
        )}

        <SegmentedControl
          options={[
            { value: 'past', label: t('history.past') },
            { value: 'upcoming', label: t('history.upcoming') },
          ]}
          value={tab}
          onChange={setTab}
          accessibilityLabel={t('history.title')}
          testIDPrefix="paymentTab_"
        />
      </>
    );
  }, [subscription, colors, pastPayments, totalSoFar, currency, formatDate, tab]);

  const empty = (text: string) => (
    <Text style={[styles.hint, { color: colors.secondaryText }]} testID="paymentHistoryEmpty">
      {text}
    </Text>
  );

  const pastHeader = (
    <View style={[styles.header, styles.item]}>
      {top}
      {pastPayments.length > 0 ? (
        <>
          <View style={styles.filters}>
            {PAYMENT_FILTERS.filter((f) => f === 'all' || counts[f] > 0).map((f) => {
              const on = filter === f;
              return (
                <Pressable
                  key={f}
                  onPress={() => setFilter(f)}
                  style={[
                    styles.filter,
                    on
                      ? { backgroundColor: colors.primary, borderColor: colors.primary }
                      : { borderColor: colors.border },
                  ]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  testID={`paymentFilter_${f}`}
                >
                  <Text style={[styles.filterText, { color: on ? colors.onPrimary : colors.text }]}>
                    {FILTER_LABELS[f]()} · {counts[f]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={[styles.hint, { color: colors.secondaryText }]}>
            {t('history.tapToLog')}
          </Text>
        </>
      ) : (
        empty(t('history.noPast'))
      )}
    </View>
  );

  const upcomingHeader = (
    <View style={[styles.header, styles.item]}>
      {top}
      {futurePayments.length === 0 && empty(t('history.noUpcoming'))}
    </View>
  );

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

      <View style={[styles.container, { backgroundColor: colors.background }]}>
        {built.size === 0 && (
          <View style={{ paddingTop: SPACING.xl }}>
            <View style={[styles.header, styles.item]}>{top}</View>
            <PaymentRowsPlaceholder />
          </View>
        )}
        {(['past', 'upcoming'] as const)
          .filter((which) => built.has(which))
          .map((which) => {
            const hidden = which !== shownTab;
            const listProps = {
              contentContainerStyle: { paddingTop: SPACING.xl, paddingBottom: insets.bottom + 24 },
              showsVerticalScrollIndicator: false,
            };
            return (
              <View
                key={which}
                style={[StyleSheet.absoluteFill, hidden && styles.hidden]}
                pointerEvents={hidden ? 'none' : 'auto'}
                accessibilityElementsHidden={hidden}
                importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}
                testID={`paymentList_${which}`}
              >
                {which === 'past' ? (
                  <FlashList
                    data={pastItems}
                    renderItem={renderPast}
                    keyExtractor={(item) =>
                      item.kind === 'year' ? `year-${item.year.year}` : paymentDay(item.entry.date)
                    }
                    getItemType={(item) => item.kind}
                    stickyHeaderIndices={stickyYears}
                    ListHeaderComponent={pastHeader}
                    {...listProps}
                  />
                ) : (
                  <FlashList
                    data={futurePayments}
                    renderItem={renderUpcoming}
                    keyExtractor={(item) => paymentDay(item.date)}
                    ListHeaderComponent={upcomingHeader}
                    {...listProps}
                  />
                )}
              </View>
            );
          })}
      </View>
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

/** Shaped like a few payment rows, while the list is on its way. */
function PaymentRowsPlaceholder() {
  const { colors } = useTheme();
  const pulse = useSkeletonPulse();
  return (
    <Animated.View
      style={[styles.item, styles.placeholderRows, pulse]}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={t('common.loading')}
      testID="paymentHistoryLoading"
    >
      {[0, 1, 2, 3].map((i) => (
        <View
          key={i}
          style={[styles.paymentRow, { backgroundColor: colors.card, borderColor: colors.border }]}
        >
          <View style={styles.placeholderLeft}>
            <SkeletonBar width={24} height={24} round />
            <View style={styles.placeholderText}>
              <SkeletonBar width="60%" height={14} />
              <SkeletonBar width="40%" height={12} />
            </View>
          </View>
          <SkeletonBar width={56} height={16} />
        </View>
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  placeholderRows: { gap: SPACING.sm },
  placeholderLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  placeholderText: { flex: 1, gap: SPACING.sm },
  receipts: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  // Horizontal padding sits on each item, so pinned year headings line up.
  item: {
    paddingHorizontal: SPACING.xl,
  },
  rowGap: {
    paddingBottom: SPACING.sm,
  },
  hidden: {
    opacity: 0,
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
  filters: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  filter: {
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.md,
    borderRadius: BORDER_RADIUS.round,
    borderWidth: 1,
  },
  filterText: {
    fontSize: FONT_SIZE.sm,
    fontFamily: FONT_FAMILY.semiBold,
  },
  hint: {
    fontSize: FONT_SIZE.sm,
    fontFamily: FONT_FAMILY.medium,
  },
  yearHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingVertical: SPACING.md,
  },
  yearTitle: {
    fontSize: FONT_SIZE.lg,
    fontFamily: FONT_FAMILY.bold,
  },
  yearSummary: {
    flex: 1,
    textAlign: 'right',
    fontSize: FONT_SIZE.sm,
    fontFamily: FONT_FAMILY.medium,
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
});
