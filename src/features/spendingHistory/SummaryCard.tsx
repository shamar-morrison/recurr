import { InformationCircleIcon } from '@hugeicons/core-free-icons';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/src/components/ui/AppIcon';
import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { t } from '@/src/i18n';
import { formatMoney } from '@/src/utils/formatMoney';
import type { HistoryRange, SpendingHistory } from './history';
import { fullDayLabel, percentLabel } from './parts';

/** How each range names the period before it. */
const COMPARED: Record<
  Exclude<HistoryRange, 'all'>,
  { vs: () => string; sameAs: () => string; nothing: () => string }
> = {
  '6months': {
    vs: () => t('spendingHistory.vs6Months'),
    sameAs: () => t('spendingHistory.sameAs6Months'),
    nothing: () => t('spendingHistory.nothing6Months'),
  },
  '12months': {
    vs: () => t('spendingHistory.vs12Months'),
    sameAs: () => t('spendingHistory.sameAs12Months'),
    nothing: () => t('spendingHistory.nothing12Months'),
  },
  year: {
    vs: () => t('spendingHistory.vsLastYear'),
    sameAs: () => t('spendingHistory.sameAsLastYear'),
    nothing: () => t('spendingHistory.nothingLastYear'),
  },
};

/** "↑ 8% vs the 6 months before", or null with nothing to compare. */
export function changeText(history: SpendingHistory, range: HistoryRange): string | null {
  const { total, previousTotal } = history;
  if (range === 'all' || previousTotal === null) return null;
  const key = COMPARED[range];
  if (previousTotal === 0)
    return total > 0 ? t('spendingHistory.changeFromNothing', { vs: key.nothing() }) : null;
  const ratio = (total - previousTotal) / previousTotal;
  if (Math.abs(ratio) < 0.005) return t('spendingHistory.changeSame', { vs: key.sameAs() });
  return t(ratio > 0 ? 'spendingHistory.changeUp' : 'spendingHistory.changeDown', {
    percent: percentLabel(Math.abs(ratio)),
    vs: key.vs(),
  });
}

/** The period's total, how it compares, and how much of it was logged. */
export function SummaryCard({
  history,
  range,
  currency,
}: {
  history: SpendingHistory;
  range: HistoryRange;
  currency: string;
}) {
  const { colors } = useTheme();
  const [showNote, setShowNote] = useState(false);
  const money = (amount: number) => formatMoney(amount, currency);
  const change = changeText(history, range);
  const loggedShare = history.total > 0 ? history.logged / history.total : 0;

  return (
    <View
      style={[styles.card, { backgroundColor: colors.primary, shadowColor: colors.primary }]}
      testID="historySummary"
    >
      <View style={styles.titleRow}>
        <Text style={styles.label}>
          {t('spendingHistory.spent')} ·{' '}
          {t('spendingHistory.period', {
            from: fullDayLabel(history.from),
            to: fullDayLabel(history.to),
          })}
        </Text>
        <Pressable
          onPress={() => setShowNote((v) => !v)}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={t('spendingHistory.aboutFigures')}
          accessibilityState={{ expanded: showNote }}
          testID="historyInfo"
        >
          <AppIcon icon={InformationCircleIcon} color="#fff" size={20} />
        </Pressable>
      </View>

      <View>
        <Text style={styles.total} testID="historyTotal">
          {money(history.total)}
        </Text>
        {change ? (
          <Text style={styles.change} testID="historyChange">
            {change}
          </Text>
        ) : null}
      </View>

      <View style={styles.stats}>
        <View style={styles.stat} testID="historyAverage">
          <Text style={styles.statValue}>{money(history.average)}</Text>
          <Text style={styles.statLabel}>{t('spendingHistory.averageLabel')}</Text>
        </View>
        <View style={styles.stat} testID="historyCount">
          <Text style={styles.statValue}>{history.count}</Text>
          <Text style={styles.statLabel}>
            {t('spendingHistory.chargesLabel', { count: history.count })}
          </Text>
        </View>
      </View>

      {history.total > 0 && (
        <View style={styles.split} testID="historyLoggedSplit">
          <View style={styles.bar}>
            {history.logged > 0 && <View style={[styles.logged, { flexGrow: loggedShare }]} />}
            {history.estimated > 0 && (
              <View style={[styles.estimated, { flexGrow: 1 - loggedShare }]} />
            )}
          </View>
          <View style={styles.legend}>
            <Legend solid label={`${t('spendingHistory.logged')} ${money(history.logged)}`} />
            <Legend label={`${t('spendingHistory.estimated')} ${money(history.estimated)}`} />
          </View>
        </View>
      )}

      {showNote && (
        <Text style={styles.note} testID="historyNote">
          {t('spendingHistory.figuresNote')}
          {history.converted ? ` ${t('spendingHistory.convertedNote', { currency })}` : ''}
        </Text>
      )}
    </View>
  );
}

function Legend({ label, solid }: { label: string; solid?: boolean }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.dot, solid ? styles.logged : styles.estimated]} />
      <Text style={styles.legendText}>{label}</Text>
    </View>
  );
}

const white = '#fff';

const styles = StyleSheet.create({
  card: {
    borderRadius: BORDER_RADIUS.surface,
    padding: SPACING.xxl,
    gap: SPACING.lg,
    shadowOpacity: 0.3,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 4,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  label: {
    flex: 1,
    color: white,
    opacity: 0.85,
    fontSize: FONT_SIZE.sm,
    fontFamily: FONT_FAMILY.semiBold,
  },
  total: {
    color: white,
    fontSize: 36,
    fontFamily: FONT_FAMILY.bold,
    letterSpacing: -1,
  },
  change: {
    color: white,
    opacity: 0.9,
    fontSize: FONT_SIZE.md,
    fontFamily: FONT_FAMILY.semiBold,
    marginTop: 2,
  },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  stat: {
    flexGrow: 1,
    flexBasis: 0,
    minWidth: 120,
    gap: 2,
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.control,
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  statValue: { color: white, fontSize: FONT_SIZE.lg, fontFamily: FONT_FAMILY.bold },
  statLabel: {
    color: white,
    opacity: 0.85,
    fontSize: FONT_SIZE.sm,
    fontFamily: FONT_FAMILY.medium,
  },
  split: { gap: SPACING.sm },
  bar: {
    flexDirection: 'row',
    height: 8,
    gap: 2,
    borderRadius: BORDER_RADIUS.round,
    overflow: 'hidden',
  },
  logged: { flexBasis: 0, minWidth: 4, backgroundColor: white },
  estimated: { flexBasis: 0, minWidth: 4, backgroundColor: 'rgba(255,255,255,0.4)' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: SPACING.lg, rowGap: SPACING.xs },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: BORDER_RADIUS.round, minWidth: 8 },
  legendText: { color: white, fontSize: FONT_SIZE.sm, fontFamily: FONT_FAMILY.medium },
  note: {
    color: white,
    opacity: 0.85,
    fontSize: FONT_SIZE.sm,
    fontFamily: FONT_FAMILY.medium,
    lineHeight: 18,
  },
});
