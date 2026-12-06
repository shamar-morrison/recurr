import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LineChart } from 'react-native-gifted-charts';

import { FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { formatMoney } from '@/src/utils/formatMoney';
import type { MonthlyTrend, TrendChange } from './trend';
import { appLocale, t } from '@/src/i18n';

const monthName = (year: number, month: number, style: 'short' | 'long') =>
  new Date(year, month, 1).toLocaleDateString(appLocale(), { month: style });

export function changeText(change: TrendChange | null): string | null {
  if (!change) return null;
  if (change.kind === 'new') return t('spending.newThisMonth');
  if (change.kind === 'same') return t('spending.sameAsLastMonth');
  return change.kind === 'up'
    ? t('spending.upVsLastMonth', { percent: change.percent })
    : t('spending.downVsLastMonth', { percent: change.percent });
}

/** What a screen reader says for the chart. */
export function trendSummary(trend: MonthlyTrend, currency: string): string {
  const { points } = trend;
  const first = points[0],
    last = points[points.length - 1];
  const money = (n: number) => formatMoney(n, currency);
  const change = trend.change;
  const summary = t('spending.chartSummary', {
    count: points.length,
    from: money(first.total),
    fromMonth: monthName(first.year, first.month, 'long'),
    to: money(last.total),
    toMonth: monthName(last.year, last.month, 'long'),
  });
  if (!change || change.kind === 'same') return t('spending.chartPlain', { summary });
  if (change.kind === 'new') return t('spending.chartNew', { summary });
  return change.kind === 'up'
    ? t('spending.chartUp', { summary, percent: change.percent })
    : t('spending.chartDown', { summary, percent: change.percent });
}

type Props = {
  trend: MonthlyTrend;
  currency: string;
  /** Room for the chart, from the card's measured size. */
  width: number;
  height: number;
  /** Off with reduce motion: no draw-in animation. */
  animate: boolean;
};

/** The back of the home card: the monthly trend, white on the card colour. */
export function TrendBack({ trend, currency, width, height, animate }: Props) {
  const { points } = trend;
  const change = changeText(trend.change);

  if (points.length < 2)
    return (
      <View style={styles.empty} testID="trendEmpty">
        <Text style={styles.emptyTitle}>{t('spending.trendLater')}</Text>
        <Text style={styles.emptyBody}>
          {t('spending.thisMonthAmount', {
            amount: `${trend.converted ? '≈ ' : ''}${formatMoney(trend.thisMonth, currency)}`,
          })}
        </Text>
      </View>
    );

  const max = Math.max(...points.map((p) => p.total));
  const edge = 12;
  const data = points.map((p, i) => ({
    value: p.total,
    label: monthName(p.year, p.month, 'short'),
    // This month is still in progress: a larger, faded point at the end.
    ...(i === points.length - 1 && {
      dataPointColor: 'rgba(255,255,255,0.55)',
      dataPointRadius: 5,
    }),
  }));

  return (
    <View style={styles.container}>
      {change && (
        <Text style={styles.change} testID="trendChange">
          {change}
        </Text>
      )}
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={trendSummary(trend, currency)}
        testID="trendChart"
      >
        <LineChart
          data={data}
          width={width}
          height={Math.max(60, height)}
          adjustToWidth
          disableScroll
          initialSpacing={edge}
          endSpacing={edge}
          spacing={(width - edge * 2) / (points.length - 1)}
          maxValue={max > 0 ? max * 1.15 : 1}
          color="#fff"
          thickness={3}
          curved
          areaChart
          startFillColor="#fff"
          endFillColor="#fff"
          startOpacity={0.25}
          endOpacity={0}
          dataPointsColor="#fff"
          dataPointsRadius={3}
          // The last stretch runs into the month in progress.
          lineSegments={[
            {
              startIndex: points.length - 2,
              endIndex: points.length - 1,
              strokeDashArray: [6, 5],
            },
          ]}
          hideRules
          hideYAxisText
          yAxisLabelWidth={0}
          yAxisThickness={0}
          xAxisThickness={0}
          xAxisLabelTextStyle={styles.axisLabel}
          isAnimated={animate}
          animationDuration={600}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: SPACING.sm },
  change: { color: '#fff', fontSize: FONT_SIZE.md, fontFamily: FONT_FAMILY.semiBold },
  axisLabel: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: FONT_SIZE.xs,
    fontFamily: FONT_FAMILY.medium,
  },
  empty: { flex: 1, justifyContent: 'center', gap: SPACING.sm },
  emptyTitle: { color: '#fff', fontSize: FONT_SIZE.lg, fontFamily: FONT_FAMILY.semiBold },
  emptyBody: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: FONT_SIZE.md,
    fontFamily: FONT_FAMILY.medium,
  },
});
