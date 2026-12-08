import React, { useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { t } from '@/src/i18n';
import { formatMoney } from '@/src/utils/formatMoney';
import type { HistoryMonth } from './history';
import { monthLabel, Section } from './parts';

const PLOT_HEIGHT = 140;
/** Past this many months the bars keep their width and the chart scrolls. */
const FIT_MONTHS = 12;
const SCROLL_BAR_WIDTH = 30;
const BAR_GAP = 8;
/** A dash and the gap after it. */
const DASH_STEP = 8;

type Props = {
  months: HistoryMonth[];
  average: number;
  /** Index into months. */
  selected: number;
  onSelect: (index: number) => void;
  currency: string;
};

/**
 * A bar a month, logged payments solid and estimates lighter on top, with
 * the monthly average dashed across. Tapping a bar picks that month.
 */
export function MonthChart({ months, average, selected, onSelect, currency }: Props) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const scroll = useRef<ScrollView>(null);
  const max = Math.max(average, ...months.map((m) => m.total)) || 1;
  const scrolls = months.length > FIT_MONTHS;
  const px = (amount: number) => (amount / max) * PLOT_HEIGHT;
  const rowWidth = months.length * (SCROLL_BAR_WIDTH + BAR_GAP);
  // Enough dashes to cross the row, whether it fits the screen or scrolls.
  const dashes = Math.ceil(Math.max(width, rowWidth) / DASH_STEP);

  const bars = (
    <View style={[styles.plotRow, scrolls && { width: rowWidth }]}>
      {average > 0 && (
        <View
          pointerEvents="none"
          style={[styles.average, { top: PLOT_TOP + PLOT_HEIGHT - px(average) }]}
          testID="historyAverageLine"
        >
          {Array.from({ length: dashes }, (_, i) => (
            <View key={i} style={[styles.dash, { backgroundColor: colors.secondaryText }]} />
          ))}
        </View>
      )}
      {months.map((m, i) => {
        const isSelected = i === selected;
        // Each January, and the first bar, unless a January follows it right
        // away: the year runs into the next column, so two would collide.
        const showYear = m.month === 0 || (i === 0 && months[1]?.month !== 0);
        return (
          <Pressable
            key={`${m.year}-${m.month}`}
            onPress={() => onSelect(i)}
            style={[styles.column, scrolls && { width: SCROLL_BAR_WIDTH, flex: 0 }]}
            accessibilityRole="button"
            accessibilityLabel={t('spendingHistory.barA11y', {
              month: monthLabel(m.year, m.month, 'long'),
              amount: formatMoney(m.total, currency),
            })}
            accessibilityState={{ selected: isSelected }}
            testID={`historyBar_${i}`}
          >
            <View style={[styles.plot, !isSelected && styles.dimmed]}>
              {m.estimated > 0 && (
                <View
                  style={[
                    styles.segment,
                    styles.top,
                    { height: px(m.estimated), backgroundColor: colors.primary, opacity: 0.35 },
                  ]}
                />
              )}
              {m.logged > 0 && (
                <View
                  style={[
                    styles.segment,
                    m.estimated <= 0 && styles.top,
                    { height: px(m.logged), backgroundColor: colors.primary },
                  ]}
                />
              )}
            </View>
            {/* A month gets its bar and the gaps beside it: "Mar" is wider than a bar. */}
            <View style={styles.labelSlot}>
              <Text
                style={[
                  styles.label,
                  { color: isSelected ? colors.text : colors.secondaryText },
                  isSelected && styles.labelSelected,
                ]}
                numberOfLines={1}
                testID={`historyBarLabel_${i}`}
              >
                {monthLabel(m.year, m.month, 'short')}
              </Text>
            </View>
            <View style={styles.yearSlot}>
              {showYear && (
                <Text
                  style={[styles.year, { color: colors.secondaryText }]}
                  numberOfLines={1}
                  testID={`historyBarYear_${i}`}
                >
                  {m.year}
                </Text>
              )}
            </View>
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <Section title={t('spendingHistory.chartTitle')} testID="historyChart">
      <View style={styles.legend}>
        <Legend color={colors.primary} label={t('spendingHistory.logged')} />
        <Legend color={colors.primary} faded label={t('spendingHistory.estimated')} />
        <View style={styles.legendItem}>
          <View style={[styles.legendDash, { backgroundColor: colors.secondaryText }]} />
          <Text style={[styles.legendText, { color: colors.secondaryText }]}>
            {t('spendingHistory.average')} {formatMoney(average, currency)}
          </Text>
        </View>
      </View>
      {scrolls ? (
        <ScrollView
          ref={scroll}
          horizontal
          showsHorizontalScrollIndicator={false}
          // The latest months first.
          onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}
        >
          {bars}
        </ScrollView>
      ) : (
        bars
      )}
    </Section>
  );
}

function Legend({ color, label, faded }: { color: string; label: string; faded?: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }, faded && { opacity: 0.35 }]} />
      <Text style={[styles.legendText, { color: colors.secondaryText }]}>{label}</Text>
    </View>
  );
}

// Room above the tallest bar.
const PLOT_TOP = SPACING.sm;

const styles = StyleSheet.create({
  plotRow: { flexDirection: 'row', gap: BAR_GAP, paddingTop: PLOT_TOP },
  column: { flex: 1, alignItems: 'center' },
  plot: { height: PLOT_HEIGHT, width: '100%', justifyContent: 'flex-end' },
  dimmed: { opacity: 0.55 },
  segment: { width: '100%' },
  top: { borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  labelSlot: { alignSelf: 'stretch', alignItems: 'center', marginHorizontal: -BAR_GAP / 2 },
  label: { marginTop: SPACING.xs, fontSize: FONT_SIZE.xs, fontFamily: FONT_FAMILY.medium },
  labelSelected: { fontFamily: FONT_FAMILY.bold },
  // The year starts under its bar and may run on under the next one.
  yearSlot: { alignSelf: 'stretch', height: 14 },
  year: {
    position: 'absolute',
    left: 0,
    width: 48,
    fontSize: FONT_SIZE.xs,
    fontFamily: FONT_FAMILY.medium,
  },
  average: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    gap: DASH_STEP - 4,
    overflow: 'hidden',
    zIndex: 1,
  },
  dash: { width: 4, height: 1.5 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: SPACING.lg, rowGap: SPACING.xs },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 10, height: 10, borderRadius: BORDER_RADIUS.compact / 2 },
  legendDash: { width: 12, height: 1.5 },
  legendText: { fontSize: FONT_SIZE.sm, fontFamily: FONT_FAMILY.medium },
});
