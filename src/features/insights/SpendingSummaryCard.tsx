import { InformationCircleIcon } from '@hugeicons/core-free-icons';
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/src/components/ui/AppIcon';
import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import type { SubscriptionCategory } from '@/src/features/subscriptions/types';
import { appLocale, t } from '@/src/i18n';
import { categoryLabel } from '@/src/i18n/labels';
import { formatMoney } from '@/src/utils/formatMoney';
import type { SpendingSummary } from './spendingSummary';

/** Category segments in white on the brand colour, largest first. */
const SEGMENT_OPACITY = [1, 0.7, 0.45, 0.25];

type Props = {
  summary: SpendingSummary;
  /** Paid in the last 12 months, estimates for unlogged payments included. */
  paidLast12Months: number;
  currency: string;
  loading?: boolean;
};

/** The top of Insights: what your subscriptions cost, where it goes, and what changed. */
export function SpendingSummaryCard({ summary, paidLast12Months, currency, loading }: Props) {
  const { colors } = useTheme();
  const [showNote, setShowNote] = useState(false);
  const money = (amount: number) => formatMoney(amount, currency);
  const percent = new Intl.NumberFormat(appLocale(), {
    style: 'percent',
    maximumFractionDigits: 0,
  });

  return (
    <View
      style={[styles.card, { backgroundColor: colors.primary, shadowColor: colors.primary }]}
      testID="insightsSpendingCard"
    >
      <View style={styles.titleRow}>
        <Text style={styles.title}>{t('insights.costTitle')}</Text>
        <Pressable
          onPress={() => setShowNote((v) => !v)}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={t('insights.aboutFigures')}
          accessibilityState={{ expanded: showNote }}
          testID="insightsSpendingInfo"
        >
          <AppIcon icon={InformationCircleIcon} color="#fff" size={20} />
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.loadingRow} testID="insightsLoading">
          <ActivityIndicator color="#fff" />
          <Text style={styles.loadingText}>{t('insights.calculating')}</Text>
        </View>
      ) : (
        <>
          {summary.activeCount > 0 ? (
            <View>
              <Text style={styles.headline} testID="insightsYearlyCost">
                {money(summary.yearly)}
                <Text style={styles.headlineUnit}> {t('insights.perYear')}</Text>
              </Text>
              <Text style={styles.subline} testID="insightsMonthlyCost">
                {t('insights.monthAndDay', {
                  month: money(summary.monthly),
                  day: money(summary.daily),
                })}
              </Text>
            </View>
          ) : (
            <Text style={styles.subline} testID="insightsNoActive">
              {t('insights.noActive')}
            </Text>
          )}

          {summary.categories.length > 0 && (
            <View style={styles.categories} testID="insightsCategoryBar">
              <View style={styles.bar}>
                {summary.categories.map((c, i) => (
                  <View
                    key={c.category}
                    style={[
                      styles.segment,
                      { flexGrow: c.share, opacity: SEGMENT_OPACITY[i] ?? 0.25 },
                    ]}
                  />
                ))}
              </View>
              <View style={styles.legend}>
                {summary.categories.map((c, i) => (
                  <View key={c.category} style={styles.legendItem}>
                    <View style={[styles.dot, { opacity: SEGMENT_OPACITY[i] ?? 0.25 }]} />
                    <Text style={styles.legendText}>
                      {categoryLabel(c.category as SubscriptionCategory)}{' '}
                      <Text style={styles.legendPercent}>{percent.format(c.share)}</Text>
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          <View style={styles.tiles}>
            <Tile
              value={String(summary.activeCount)}
              label={t('insights.activeLabel', { count: summary.activeCount })}
              testID="insightsActiveCount"
            />
            <Tile
              value={money(paidLast12Months)}
              label={t('insights.paidLast12Months')}
              testID="insightsPaidLast12Months"
            />
            {summary.priceRises.count > 0 && (
              <Tile
                value={`+${t('insights.perMonth', { amount: money(summary.priceRises.monthly) })}`}
                label={t('insights.priceRises', { count: summary.priceRises.count })}
                testID="insightsPriceRises"
              />
            )}
          </View>
        </>
      )}

      {showNote && (
        <Text style={styles.note} testID="insightsSpendingNote">
          {t('insights.figuresNote')}
        </Text>
      )}
    </View>
  );
}

function Tile({ value, label, testID }: { value: string; label: string; testID: string }) {
  return (
    <View style={styles.tile} testID={testID}>
      <Text style={styles.tileValue}>{value}</Text>
      <Text style={styles.tileLabel}>{label}</Text>
    </View>
  );
}

const white = '#fff';

const styles = StyleSheet.create({
  card: {
    borderRadius: BORDER_RADIUS.surface,
    padding: SPACING.xxl,
    shadowOpacity: 0.3,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 4,
    gap: SPACING.lg,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  title: {
    flexShrink: 1,
    color: white,
    fontSize: FONT_SIZE.md,
    fontFamily: FONT_FAMILY.semiBold,
    opacity: 0.85,
  },
  headline: {
    color: white,
    fontSize: FONT_SIZE.hero,
    fontFamily: FONT_FAMILY.bold,
    letterSpacing: -0.6,
  },
  headlineUnit: {
    fontSize: FONT_SIZE.lg,
    fontFamily: FONT_FAMILY.semiBold,
    letterSpacing: 0,
  },
  subline: {
    color: white,
    fontSize: FONT_SIZE.md,
    fontFamily: FONT_FAMILY.medium,
    opacity: 0.85,
    marginTop: 2,
  },
  categories: { gap: SPACING.sm },
  bar: {
    flexDirection: 'row',
    height: 10,
    gap: 2,
    borderRadius: BORDER_RADIUS.round,
    overflow: 'hidden',
  },
  segment: { flexBasis: 0, minWidth: 4, backgroundColor: white },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: SPACING.md, rowGap: SPACING.xs },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: BORDER_RADIUS.round, backgroundColor: white },
  legendText: { color: white, fontSize: FONT_SIZE.sm, fontFamily: FONT_FAMILY.medium },
  legendPercent: { fontFamily: FONT_FAMILY.bold },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  tile: {
    flexGrow: 1,
    flexBasis: 0,
    minWidth: 92,
    gap: 2,
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.control,
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  tileValue: { color: white, fontSize: FONT_SIZE.lg, fontFamily: FONT_FAMILY.bold },
  tileLabel: {
    color: white,
    fontSize: FONT_SIZE.sm,
    fontFamily: FONT_FAMILY.medium,
    opacity: 0.85,
  },
  loadingRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  loadingText: { color: white, fontSize: FONT_SIZE.md, fontFamily: FONT_FAMILY.semiBold },
  note: {
    color: white,
    fontSize: FONT_SIZE.sm,
    fontFamily: FONT_FAMILY.medium,
    lineHeight: 18,
    opacity: 0.85,
  },
});
