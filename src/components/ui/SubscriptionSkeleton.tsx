import React, { useEffect } from 'react';
import { StyleSheet, View, type DimensionValue } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { BORDER_RADIUS, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { useReduceMotionSetting } from '@/src/hooks/useReduceMotionSetting';
import { t } from '@/src/i18n';

const SHADOW = 'rgba(15,23,42,0.12)';

type Props = {
  count: number;
  /** The home screen's layout: rows, or cards two to a row. */
  mode: 'list' | 'grid';
  /** What screen readers hear; "Loading…" by default. */
  label?: string;
  testID?: string;
};

/**
 * Stand-ins for subscriptions still on their way, shaped like the home
 * screen's rows or cards so nothing jumps when the real ones arrive. They
 * pulse together, gently; with reduce motion on, they hold still.
 */
export function SubscriptionSkeletons({ count, mode, label, testID }: Props) {
  const style = useSkeletonPulse();
  if (count <= 0) return null;

  const cards = Array.from({ length: count }, (_, i) =>
    mode === 'grid' ? <GridCard key={i} /> : <ListRow key={i} />
  );
  return (
    <Animated.View
      style={style}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label ?? t('common.loading')}
      testID={testID}
    >
      {mode === 'grid'
        ? Array.from({ length: Math.ceil(count / 2) }, (_, r) => (
            <View key={r} style={styles.gridRow}>
              {cards.slice(r * 2, r * 2 + 2)}
              {r * 2 + 1 >= count && <View style={styles.gridSpace} />}
            </View>
          ))
        : cards}
    </Animated.View>
  );
}

/**
 * The gentle pulse every placeholder shares: put it on the view that holds
 * them so they pulse together. Still with reduce motion on.
 */
export function useSkeletonPulse() {
  const reduceMotion = useReduceMotionSetting();
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (reduceMotion) {
      pulse.value = 1;
      return;
    }
    pulse.value = withRepeat(
      withTiming(0.45, { duration: 800, easing: Easing.inOut(Easing.ease) }),
      -1,
      true
    );
  }, [reduceMotion, pulse]);

  return useAnimatedStyle(() => ({ opacity: pulse.value }));
}

/** One placeholder bar: the theme's border colour unless `color` is given. */
export function SkeletonBar({
  width,
  height,
  round,
  color,
}: {
  width: DimensionValue;
  height: number;
  round?: boolean;
  color?: string;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        width,
        height,
        borderRadius: round ? BORDER_RADIUS.round : BORDER_RADIUS.compact,
        backgroundColor: color ?? colors.border,
      }}
    />
  );
}

const Bar = SkeletonBar;

function ListRow() {
  const { colors } = useTheme();
  return (
    <View style={[styles.row, { backgroundColor: colors.card }]} testID="skeletonRow">
      <View style={[styles.logo, { width: 52, height: 52, backgroundColor: colors.border }]} />
      <View style={styles.rowBody}>
        <View style={styles.rowLine}>
          <Bar width="45%" height={14} />
          <Bar width={56} height={14} />
        </View>
        <View style={styles.rowLine}>
          <Bar width={72} height={18} round />
          <Bar width={84} height={12} />
        </View>
      </View>
    </View>
  );
}

function GridCard() {
  const { colors } = useTheme();
  return (
    <View style={[styles.gridCard, { backgroundColor: colors.card }]} testID="skeletonCard">
      <View style={[styles.logo, { width: 40, height: 40, backgroundColor: colors.border }]} />
      <Bar width="70%" height={14} />
      <Bar width={64} height={18} round />
      <Bar width="50%" height={16} />
      <Bar width="60%" height={12} />
    </View>
  );
}

const card = {
  borderRadius: BORDER_RADIUS.surface,
  shadowColor: SHADOW,
  shadowOpacity: 0.08,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  marginBottom: SPACING.md,
} as const;

const styles = StyleSheet.create({
  row: {
    ...card,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.lg,
    padding: SPACING.lg,
  },
  logo: { borderRadius: BORDER_RADIUS.control },
  rowBody: { flex: 1, gap: 10 },
  rowLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  gridRow: { flexDirection: 'row', gap: SPACING.md },
  gridCard: { ...card, flex: 1, alignItems: 'center', padding: SPACING.lg, gap: SPACING.sm },
  gridSpace: { flex: 1 },
});
