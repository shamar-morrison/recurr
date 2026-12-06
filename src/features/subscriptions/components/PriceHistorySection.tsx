import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { PricePeriod, priceTimeline } from '@/src/features/subscriptions/priceHistory';
import type { Subscription } from '@/src/features/subscriptions/types';
import { formatMoney } from '@/src/utils/formatMoney';
import { t } from '@/src/i18n';

interface PriceHistorySectionProps {
  subscription: Subscription;
  formatDate: (date: Date) => string;
  onUndo: () => void;
}

/** "+$2.50 (+16%)", "−£1.00 (−9%)", or "Currency changed". */
function describeChange(newer: PricePeriod, older: PricePeriod): string {
  if (newer.currency !== older.currency) return t('priceChange.currencyChanged');
  const diff = newer.amount - older.amount;
  const sign = diff > 0 ? '+' : diff < 0 ? '−' : '';
  const pct = older.amount > 0 ? Math.round((Math.abs(diff) / older.amount) * 100) : null;
  const money = formatMoney(Math.abs(diff), newer.currency);
  return pct === null ? `${sign}${money}` : `${sign}${money} (${sign}${pct}%)`;
}

function dayBefore(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1);
}

/**
 * Price periods for a subscription whose price has changed, newest first,
 * with the change from the previous price and an undo for the latest one.
 * Renders nothing if the price never changed.
 */
export function PriceHistorySection({
  subscription,
  formatDate,
  onUndo,
}: PriceHistorySectionProps) {
  const { colors } = useTheme();
  if (!subscription.priceHistory?.length) return null;

  const periods = priceTimeline(subscription);

  return (
    <View testID="priceHistorySection">
      <View style={[styles.card, { backgroundColor: colors.card }]}>
        {periods.map((period, i) => {
          const older = periods[i + 1];
          const change = older ? describeChange(period, older) : null;
          const up = older && period.currency === older.currency && period.amount > older.amount;
          const down = older && period.currency === older.currency && period.amount < older.amount;
          return (
            <View
              key={`${period.from.getTime()}-${i}`}
              style={[
                styles.period,
                i > 0 && {
                  borderTopWidth: StyleSheet.hairlineWidth,
                  borderTopColor: colors.border,
                },
              ]}
            >
              <View style={styles.periodTop}>
                <Text
                  style={[styles.amount, { color: colors.text }]}
                  numberOfLines={1}
                  testID="pricePeriodAmount"
                >
                  {formatMoney(period.amount, period.currency)}
                </Text>
                {change && (
                  <Text
                    style={[
                      styles.change,
                      {
                        color: up ? colors.warning : down ? colors.positive : colors.secondaryText,
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {change}
                  </Text>
                )}
              </View>
              <Text style={[styles.range, { color: colors.secondaryText }]}>
                {period.until
                  ? `${formatDate(period.from)} – ${formatDate(dayBefore(period.until))}`
                  : t('priceChange.since', { date: formatDate(period.from) })}
              </Text>
            </View>
          );
        })}
      </View>

      <Pressable
        onPress={onUndo}
        style={({ pressed }) => [styles.undo, pressed && { opacity: 0.6 }]}
        testID="priceHistoryUndo"
      >
        <Text style={[styles.undoText, { color: colors.tint }]}>{t('priceChange.undoLast')}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: BORDER_RADIUS.surface,
    overflow: 'hidden',
  },
  period: {
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
    gap: 2,
  },
  periodTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  amount: {
    flexShrink: 1,
    fontSize: FONT_SIZE.lg,
    fontFamily: FONT_FAMILY.bold,
  },
  change: {
    flexShrink: 0,
    fontSize: FONT_SIZE.sm,
    fontFamily: FONT_FAMILY.semiBold,
  },
  range: {
    fontSize: FONT_SIZE.sm,
    fontFamily: FONT_FAMILY.medium,
  },
  undo: {
    alignSelf: 'flex-start',
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.xs,
  },
  undoText: {
    fontSize: FONT_SIZE.md,
    fontFamily: FONT_FAMILY.semiBold,
  },
});
