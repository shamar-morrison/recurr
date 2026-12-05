import AsyncStorage from '@react-native-async-storage/async-storage';
import { ArrowTurnBackwardIcon, ChartLineData02Icon } from '@hugeicons/core-free-icons';
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/src/components/ui/AppIcon';
import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { formatMoney } from '@/src/utils/formatMoney';
import type { MonthlyTrend } from './trend';

/** Device-local: the hint shows until the card is first flipped. */
export const TREND_HINT_KEY = 'home:trendHintSeen:v1';

type Props = {
  trend: MonthlyTrend;
  currency: string;
  /** Subscriptions with a charge still to come this month. */
  activeCount: number;
  /** The budget meter or hint, which keeps its own taps. */
  budget?: React.ReactNode;
};

/**
 * The home card. The front shows this month's charges; tapping it turns the
 * card over to show the spending trend. It always opens on the front.
 */
export function SpendingCard({ trend, currency, activeCount, budget }: Props) {
  const { colors } = useTheme();
  const [flipped, setFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(TREND_HINT_KEY)
      .then((seen) => !cancelled && setShowHint(seen !== '1'))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const flip = useCallback(() => {
    setFlipped((f) => !f);
    if (showHint) {
      setShowHint(false);
      AsyncStorage.setItem(TREND_HINT_KEY, '1').catch(() => {});
    }
  }, [showHint]);

  const money = (amount: number) =>
    `${trend.converted ? '≈ ' : ''}${formatMoney(amount, currency)}`;
  const toCome =
    trend.thisMonth === 0
      ? 'No charges this month'
      : trend.stillToCome === 0
        ? 'Nothing more to pay this month'
        : `${money(trend.stillToCome)} still to come`;

  return (
    <View style={[styles.shadow, { backgroundColor: colors.primary, shadowColor: colors.primary }]}>
      <Pressable
        onPress={flip}
        style={styles.card}
        accessibilityRole="button"
        accessibilityLabel={flipped ? 'Show this month' : 'Show spending trend'}
        testID="spendingCard"
      >
        {flipped ? (
          <View style={styles.face} testID="spendingCardBack">
            <View style={styles.labelRow}>
              <Text style={styles.label}>Spending trend</Text>
              <FlipIcon flipped />
            </View>
          </View>
        ) : (
          <View style={styles.face} testID="spendingCardFront">
            <View style={styles.labelRow}>
              <Text style={styles.label}>This month</Text>
              <View style={styles.labelRight}>
                <View style={styles.currencyBadge}>
                  <Text style={styles.currencyBadgeText}>{currency}</Text>
                </View>
                <FlipIcon flipped={false} />
              </View>
            </View>
            <View>
              <Text style={styles.amount} testID="spendingCardTotal">
                {money(trend.thisMonth)}
              </Text>
              <Text style={styles.toCome} testID="spendingCardToCome">
                {toCome}
              </Text>
            </View>
            <View style={styles.pill}>
              <View style={styles.countCircle}>
                <Text style={[styles.countText, { color: colors.primary }]}>{activeCount}</Text>
              </View>
              <Text style={styles.pillLabel}>Active subscriptions this month</Text>
            </View>
            {budget}
            {showHint && (
              <Text style={styles.hint} testID="spendingCardHint">
                Tap to see your trend
              </Text>
            )}
          </View>
        )}
      </Pressable>
    </View>
  );
}

function FlipIcon({ flipped }: { flipped: boolean }) {
  return (
    <View style={styles.flipIcon}>
      <AppIcon
        icon={flipped ? ArrowTurnBackwardIcon : ChartLineData02Icon}
        color="#fff"
        size={16}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  // The shadow sits on a wrapper that never rotates (Android redraws a
  // rotating elevation badly).
  shadow: {
    borderRadius: BORDER_RADIUS.surface,
    shadowOpacity: 0.3,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 4,
  },
  card: { borderRadius: BORDER_RADIUS.surface },
  face: { padding: SPACING.xxl, gap: SPACING.lg },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  labelRight: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  label: {
    color: '#fff',
    fontSize: FONT_SIZE.lg,
    fontFamily: FONT_FAMILY.semiBold,
    letterSpacing: -0.1,
    opacity: 0.9,
  },
  currencyBadge: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: BORDER_RADIUS.compact,
    paddingHorizontal: SPACING.lg,
    paddingVertical: 6,
  },
  currencyBadgeText: {
    color: '#fff',
    fontFamily: FONT_FAMILY.bold,
    fontSize: FONT_SIZE.md,
    letterSpacing: 0.3,
  },
  flipIcon: {
    width: 30,
    height: 30,
    borderRadius: BORDER_RADIUS.round,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  amount: { color: '#fff', fontSize: 42, fontFamily: FONT_FAMILY.bold, letterSpacing: -1.5 },
  toCome: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: FONT_SIZE.md,
    fontFamily: FONT_FAMILY.semiBold,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: 'rgba(0,0,0,0.15)',
    borderRadius: BORDER_RADIUS.compact,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
  },
  countCircle: {
    width: 28,
    height: 28,
    borderRadius: BORDER_RADIUS.round,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: { fontSize: FONT_SIZE.md, fontFamily: FONT_FAMILY.bold },
  pillLabel: { color: '#fff', fontSize: 14, fontFamily: FONT_FAMILY.semiBold },
  hint: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: FONT_SIZE.sm,
    fontFamily: FONT_FAMILY.medium,
    textAlign: 'center',
  },
});
