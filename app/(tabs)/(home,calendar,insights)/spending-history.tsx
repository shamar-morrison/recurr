import { Cancel01Icon } from '@hugeicons/core-free-icons';
import { router } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIcon } from '@/src/components/ui/AppIcon';
import { SegmentedControl } from '@/src/components/ui/SegmentedControl';
import { SkeletonBar, useSkeletonPulse } from '@/src/components/ui/SubscriptionSkeleton';
import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { useAuth } from '@/src/features/auth/AuthProvider';
import { BySubscription, ByCategory } from '@/src/features/spendingHistory/Breakdowns';
import { type HistoryRange, spendingHistory } from '@/src/features/spendingHistory/history';
import { MonthChart } from '@/src/features/spendingHistory/MonthChart';
import { MonthDetail } from '@/src/features/spendingHistory/MonthDetail';
import { SummaryCard } from '@/src/features/spendingHistory/SummaryCard';
import { WhatChanged } from '@/src/features/spendingHistory/WhatChanged';
import { useCategories } from '@/src/features/subscriptions/hooks';
import { useSubscriptionsQuery } from '@/src/features/subscriptions/subscriptionsHooks';
import type { SubscriptionCategory } from '@/src/features/subscriptions/types';
import { useDayKey } from '@/src/hooks/useDayKey';
import { useProgressiveRender } from '@/src/hooks/useProgressiveRender';
import { t } from '@/src/i18n';
import { categoryLabel } from '@/src/i18n/labels';

const RANGES: { value: HistoryRange; label: () => string }[] = [
  { value: '6months', label: () => t('spendingHistory.range6Months') },
  { value: '12months', label: () => t('spendingHistory.range12Months') },
  { value: 'year', label: () => t('spendingHistory.rangeYear') },
  { value: 'all', label: () => t('spendingHistory.rangeAll') },
];

/**
 * The range picker shows at once; everything under it waits a tick (see
 * useProgressiveRender), so the screen starts sliding in without first
 * working out and drawing the whole history.
 */
export default function SpendingHistoryScreen() {
  const { colors } = useTheme();
  const { isLoading } = useSubscriptionsQuery();
  const ready = useProgressiveRender();
  const [range, setRange] = useState<HistoryRange>('6months');

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
      edges={['bottom']}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        testID="spendingHistoryScroll"
      >
        <SegmentedControl
          options={RANGES.map((option) => ({ value: option.value, label: option.label() }))}
          value={range}
          onChange={setRange}
          accessibilityLabel={t('spendingHistory.rangeA11y')}
          testIDPrefix="range_"
        />
        {ready && !isLoading ? <HistoryBody range={range} /> : <HistoryPlaceholder />}
      </ScrollView>
    </SafeAreaView>
  );
}

/** Shaped like the summary card, the chart and a section under it. */
function HistoryPlaceholder() {
  const { colors } = useTheme();
  const pulse = useSkeletonPulse();
  const onCard = 'rgba(255,255,255,0.3)';
  return (
    <Animated.View
      style={[styles.placeholder, pulse]}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={t('spendingHistory.calculating')}
      testID="spendingHistoryLoading"
    >
      <View style={[styles.placeholderCard, { backgroundColor: colors.primary }]}>
        <SkeletonBar width="45%" height={14} color={onCard} />
        <SkeletonBar width="60%" height={40} color={onCard} />
        <SkeletonBar width="70%" height={16} color={onCard} />
      </View>
      <View style={[styles.placeholderSection, { backgroundColor: colors.card }]}>
        <SkeletonBar width="40%" height={20} />
        <View style={styles.placeholderPlot}>
          {PLACEHOLDER_BARS.map((h, i) => (
            <View key={i} style={styles.placeholderBar}>
              <SkeletonBar width="100%" height={h} />
            </View>
          ))}
        </View>
      </View>
      <View style={[styles.placeholderSection, { backgroundColor: colors.card }]}>
        <SkeletonBar width="50%" height={20} />
        <SkeletonBar width="85%" height={14} />
        <SkeletonBar width="70%" height={14} />
      </View>
    </Animated.View>
  );
}

/** Six months of bars, uneven like real spending. */
const PLACEHOLDER_BARS = [70, 95, 60, 110, 85, 120];

function HistoryBody({ range }: { range: HistoryRange }) {
  const { colors } = useTheme();
  const { settings } = useAuth();
  const currency = settings.currency ?? 'USD';
  const { customCategories } = useCategories();
  const { data: subscriptions } = useSubscriptionsQuery();
  const today = useDayKey();

  const [category, setCategory] = useState<string | null>(null);
  // The month picked on the chart; this month until one is, or if it isn't in the range.
  const [picked, setPicked] = useState<{ year: number; month: number } | null>(null);

  const history = useMemo(
    () =>
      spendingHistory(subscriptions ?? [], range, currency, {
        category,
        now: new Date(today),
      }),
    [subscriptions, range, currency, category, today]
  );
  const found = history.months.findIndex(
    (m) => m.year === picked?.year && m.month === picked.month
  );
  const selected = found >= 0 ? found : history.months.length - 1;

  const open = useCallback((id: string) => {
    router.push({ pathname: '/subscription-details', params: { id } });
  }, []);
  const colorOf = useCallback(
    (name: string) => customCategories.find((c) => c.name === name)?.color,
    [customCategories]
  );

  const hasSubscriptions = (subscriptions?.length ?? 0) > 0;
  const month = history.months[selected];

  return (
    <>
      {!hasSubscriptions ? (
        <View style={[styles.empty, { backgroundColor: colors.card }]}>
          <Text style={[styles.emptyTitle, { color: colors.text }]}>
            {t('spendingHistory.emptyTitle')}
          </Text>
          <Text style={[styles.emptyText, { color: colors.secondaryText }]}>
            {t('spendingHistory.emptyHint')}
          </Text>
        </View>
      ) : (
        <>
          {category !== null && (
            <Pressable
              onPress={() => setCategory(null)}
              style={[styles.filter, { backgroundColor: colors.selectedBackground }]}
              accessibilityRole="button"
              accessibilityHint={t('spendingHistory.clearFilter')}
              testID="historyFilter"
            >
              <Text style={[styles.filterText, { color: colors.text }]}>
                {t('spendingHistory.filtering', {
                  category: categoryLabel(category as SubscriptionCategory),
                })}
              </Text>
              <AppIcon icon={Cancel01Icon} color={colors.text} size={16} />
            </Pressable>
          )}

          <SummaryCard history={history} range={range} currency={currency} />

          {history.total === 0 && history.months.every((m) => m.charges.length === 0) ? (
            <Text style={[styles.nothing, { color: colors.secondaryText }]} testID="historyNothing">
              {t('spendingHistory.nothingInPeriod')}
            </Text>
          ) : (
            <>
              <MonthChart
                months={history.months}
                average={history.average}
                selected={selected}
                onSelect={(index) => {
                  const { year, month: m } = history.months[index];
                  setPicked({ year, month: m });
                }}
                currency={currency}
              />
              {month && <MonthDetail month={month} currency={currency} onOpen={open} />}
              <BySubscription rows={history.bySubscription} currency={currency} onOpen={open} />
            </>
          )}

          <ByCategory
            rows={history.byCategory}
            selected={category}
            onSelect={setCategory}
            currency={currency}
            colorOf={colorOf}
          />
          <WhatChanged events={history.events} onOpen={open} />
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: SPACING.lg, paddingBottom: SPACING.xxxl, gap: SPACING.lg },
  placeholder: { gap: SPACING.lg },
  placeholderCard: { borderRadius: BORDER_RADIUS.surface, padding: SPACING.xxl, gap: SPACING.lg },
  placeholderSection: {
    borderRadius: BORDER_RADIUS.surface,
    padding: SPACING.xl,
    gap: SPACING.md,
  },
  placeholderPlot: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    height: 140,
  },
  placeholderBar: { flex: 1 },
  filter: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.md,
    borderRadius: BORDER_RADIUS.round,
  },
  filterText: { fontSize: FONT_SIZE.sm, fontFamily: FONT_FAMILY.semiBold },
  nothing: { textAlign: 'center', fontSize: FONT_SIZE.md, fontFamily: FONT_FAMILY.medium },
  empty: {
    borderRadius: BORDER_RADIUS.surface,
    padding: SPACING.xxl,
    alignItems: 'center',
    gap: SPACING.sm,
  },
  emptyTitle: { fontSize: FONT_SIZE.xl, fontFamily: FONT_FAMILY.bold },
  emptyText: { fontSize: FONT_SIZE.md, fontFamily: FONT_FAMILY.medium, textAlign: 'center' },
});
