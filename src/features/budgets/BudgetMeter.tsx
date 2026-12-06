import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import type { BudgetLine } from '@/src/features/budgets/budgets';
import { formatMoney } from '@/src/utils/formatMoney';
import { t } from '@/src/i18n';

/** "$42.00 of $60.00 · $18.00 left" / "… · Over by $5.00" (+ trials note). */
export function describeBudget(line: BudgetLine, currency: string): string {
  const spent = formatMoney(line.spent, currency);
  const limit = formatMoney(line.limit, currency);
  const text =
    line.state === 'over'
      ? t('budgets.meterOver', { spent, limit, amount: formatMoney(-line.remaining, currency) })
      : t('budgets.meterLeft', { spent, limit, amount: formatMoney(line.remaining, currency) });
  return line.trialSpent > 0
    ? t('budgets.meterTrials', { text, amount: formatMoney(line.trialSpent, currency) })
    : text;
}

interface BudgetMeterProps {
  line: BudgetLine;
  currency: string;
  label: string;
  /** On the coloured home hero: white text and track. */
  onPrimary?: boolean;
}

/** A labelled progress bar for a monthly budget, coloured by state. */
export function BudgetMeter({ line, currency, label, onPrimary = false }: BudgetMeterProps) {
  const { colors } = useTheme();
  const fill =
    line.state === 'over'
      ? colors.negative
      : line.state === 'near'
        ? colors.warning
        : colors.positive;
  const textColor = onPrimary ? 'rgba(255,255,255,0.92)' : colors.secondaryText;
  const labelColor = onPrimary ? '#fff' : colors.text;

  return (
    <View style={styles.container} testID="budgetMeter">
      <View style={styles.top}>
        <Text style={[styles.label, { color: labelColor }]} numberOfLines={1}>
          {label}
        </Text>
      </View>
      <View
        style={[
          styles.track,
          { backgroundColor: onPrimary ? 'rgba(255,255,255,0.25)' : colors.cardAlt },
        ]}
      >
        <View
          style={[
            styles.fill,
            { width: `${Math.min(1, Math.max(0, line.ratio)) * 100}%`, backgroundColor: fill },
          ]}
          testID="budgetMeterFill"
        />
      </View>
      <Text style={[styles.detail, { color: textColor }]}>{describeBudget(line, currency)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: SPACING.xs,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {
    fontSize: FONT_SIZE.sm,
    fontFamily: FONT_FAMILY.semiBold,
  },
  track: {
    height: 8,
    borderRadius: BORDER_RADIUS.round,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: BORDER_RADIUS.round,
  },
  detail: {
    fontSize: FONT_SIZE.sm,
    fontFamily: FONT_FAMILY.medium,
  },
});
