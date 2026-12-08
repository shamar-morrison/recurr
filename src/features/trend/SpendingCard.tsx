import { ArrowTurnBackwardIcon, ChartLineData02Icon } from '@hugeicons/core-free-icons';
import * as Haptics from 'expo-haptics';
import React, { useCallback, useEffect, useState } from 'react';
import { type LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { AppIcon } from '@/src/components/ui/AppIcon';
import { SkeletonBar, useSkeletonPulse } from '@/src/components/ui/SubscriptionSkeleton';
import { useReduceMotionSetting } from '@/src/hooks/useReduceMotionSetting';
import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { formatMoney } from '@/src/utils/formatMoney';
import { TrendBack } from './TrendBack';
import type { MonthlyTrend } from './trend';
import { t } from '@/src/i18n';

const FLIP_MS = 450;
const FADE_MS = 200;
// Room the back face uses around the chart: padding, title row, change line.
const BACK_CHROME = SPACING.xxl * 2 + 30 + SPACING.lg + 20 + SPACING.sm + 24;

type Props = {
  trend: MonthlyTrend;
  currency: string;
  /** Subscriptions with a charge still to come this month. */
  activeCount: number;
  /** The budget meter or hint, which keeps its own taps. */
  budget?: React.ReactNode;
  /**
   * The figures aren't in yet (the list is loading, or onboarding's
   * subscriptions are on their way): placeholders instead of $0, no flip.
   */
  loading?: boolean;
};

/**
 * The home card. The front shows this month's charges; tapping turns the
 * card over (around its vertical axis) to show the spending trend. It always
 * opens on the front. With reduce motion on, the faces cross-fade instead.
 */
export function SpendingCard({ trend, currency, activeCount, budget, loading }: Props) {
  const { colors } = useTheme();
  const reduceMotion = useReduceMotionSetting();
  const [flipped, setFlipped] = useState(false);
  // The chart is built on the first flip, so the home screen opens faster.
  const [backMounted, setBackMounted] = useState(false);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const progress = useSharedValue(0); // 0 = front, 1 = back

  const flip = useCallback(() => {
    const next = !flipped;
    setFlipped(next);
    setBackMounted(true);
    // A tap mid-flip just turns the animation around.
    // ReduceMotion.Never: with reduce motion on, this is already a plain
    // cross-fade, which the system setting would otherwise skip outright.
    progress.value = withTiming(next ? 1 : 0, {
      duration: reduceMotion ? FADE_MS : FLIP_MS,
      reduceMotion: ReduceMotion.Never,
    });
    Haptics.selectionAsync().catch(() => {});
  }, [flipped, progress, reduceMotion]);

  // Loading shows its placeholders on the front: turn back to it if the card
  // was showing the trend (an account can flip it before its import starts).
  useEffect(() => {
    if (!loading) return;
    setFlipped(false);
    progress.value = 0;
  }, [loading, progress]);

  // Each face also fades out at the halfway point: some Android devices
  // ignore backfaceVisibility, which would show the other face mirrored.
  const frontStyle = useAnimatedStyle(() =>
    reduceMotion
      ? // Reset any rotation left from before reduce motion was turned on.
        { opacity: 1 - progress.value, transform: [{ perspective: 1200 }, { rotateY: '0deg' }] }
      : {
          opacity: progress.value < 0.5 ? 1 : 0,
          transform: [{ perspective: 1200 }, { rotateY: `${progress.value * 180}deg` }],
        }
  );
  const backStyle = useAnimatedStyle(() =>
    reduceMotion
      ? { opacity: progress.value, transform: [{ perspective: 1200 }, { rotateY: '0deg' }] }
      : {
          opacity: progress.value < 0.5 ? 0 : 1,
          transform: [{ perspective: 1200 }, { rotateY: `${progress.value * 180 - 180}deg` }],
        }
  );

  // The front sets the card's size; the back fills it, so nothing below moves.
  const measure = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setSize((s) => (s.width === width && s.height === height ? s : { width, height }));
  }, []);

  const money = (amount: number) =>
    `${trend.converted ? '≈ ' : ''}${formatMoney(amount, currency)}`;
  const toCome =
    trend.thisMonth === 0
      ? t('spending.noCharges')
      : trend.stillToCome === 0
        ? t('spending.nothingMore')
        : t('spending.stillToCome', { amount: money(trend.stillToCome) });
  const faceColors = { backgroundColor: colors.primary, shadowColor: colors.primary };

  return (
    // The whole card flips on a tap, but for screen readers the flip icon is
    // the button, so the card's contents (and the budget) are still read.
    <Pressable onPress={flip} disabled={loading} accessible={false} testID="spendingCard">
      <Animated.View
        onLayout={measure}
        style={[styles.face, faceColors, frontStyle]}
        pointerEvents={flipped ? 'none' : 'auto'}
        accessibilityElementsHidden={flipped}
        importantForAccessibility={flipped ? 'no-hide-descendants' : 'auto'}
        testID="spendingCardFront"
      >
        <View style={styles.labelRow}>
          <Text style={styles.label}>{t('spending.thisMonth')}</Text>
          <View style={styles.labelRight}>
            <View style={styles.currencyBadge}>
              <Text style={styles.currencyBadgeText}>{currency}</Text>
            </View>
            {!loading && <FlipIcon flipped={false} onPress={flip} />}
          </View>
        </View>
        {loading ? (
          <LoadingFigures />
        ) : (
          <>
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
              <Text style={styles.pillLabel}>{t('spending.activeThisMonth')}</Text>
            </View>
            {budget}
          </>
        )}
      </Animated.View>

      {backMounted && !loading && (
        <Animated.View
          style={[styles.face, styles.back, faceColors, backStyle]}
          pointerEvents={flipped ? 'auto' : 'none'}
          accessibilityElementsHidden={!flipped}
          importantForAccessibility={flipped ? 'auto' : 'no-hide-descendants'}
          testID="spendingCardBack"
        >
          <View style={styles.labelRow}>
            <Text style={styles.label}>{t('spending.trend')}</Text>
            <FlipIcon flipped onPress={flip} />
          </View>
          <TrendBack
            trend={trend}
            currency={currency}
            width={Math.max(0, size.width - SPACING.xxl * 2)}
            height={size.height - BACK_CHROME}
            animate={!reduceMotion}
          />
        </Animated.View>
      )}
    </Pressable>
  );
}

/** Placeholders the size of the figures, so the card keeps its shape. */
function LoadingFigures() {
  const pulse = useSkeletonPulse();
  return (
    <Animated.View
      style={[styles.loading, pulse]}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={t('home.loading')}
      testID="spendingCardLoading"
    >
      <View>
        <View style={styles.amountSlot}>
          <SkeletonBar width="55%" height={38} color={PLACEHOLDER} />
        </View>
        <View style={styles.toComeSlot}>
          <SkeletonBar width="40%" height={12} color={PLACEHOLDER} />
        </View>
      </View>
      <View style={styles.pill}>
        <View style={[styles.countCircle, { backgroundColor: PLACEHOLDER }]} />
        <SkeletonBar width="45%" height={12} color={PLACEHOLDER} />
      </View>
    </Animated.View>
  );
}

function FlipIcon({ flipped, onPress }: { flipped: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      style={styles.flipIcon}
      accessibilityRole="button"
      accessibilityLabel={flipped ? t('spending.showThisMonth') : t('spending.showTrend')}
      testID={flipped ? 'spendingCardFlipBack' : 'spendingCardFlip'}
    >
      <AppIcon
        icon={flipped ? ArrowTurnBackwardIcon : ChartLineData02Icon}
        color="#fff"
        size={16}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  face: {
    borderRadius: BORDER_RADIUS.surface,
    padding: SPACING.xxl,
    gap: SPACING.lg,
    backfaceVisibility: 'hidden',
    shadowOpacity: 0.3,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 4,
  },
  back: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden' },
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
  pillLabel: { flexShrink: 1, color: '#fff', fontSize: 14, fontFamily: FONT_FAMILY.semiBold },
  loading: { gap: SPACING.lg },
  // The heights of the lines they stand in for.
  amountSlot: { height: 51, justifyContent: 'center' },
  toComeSlot: { height: 17, justifyContent: 'center' },
});

const PLACEHOLDER = 'rgba(255,255,255,0.3)';
