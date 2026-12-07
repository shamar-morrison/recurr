import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ServiceLogo } from '@/src/components/ServiceLogo';
import { getServiceDomain } from '@/src/constants/services';
import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { t } from '@/src/i18n';
import { convertCurrency } from '@/src/lib/currencyConversion';
import { formatMoney } from '@/src/utils/formatMoney';
import type { HistoryCharge, HistoryMonth } from './history';
import { dayLabel, monthLabel, Section } from './parts';

const STATUS_LABEL: Record<HistoryCharge['status'], () => string> = {
  paid: () => t('spendingHistory.statusPaid'),
  estimated: () => t('spendingHistory.statusEstimated'),
  due: () => t('spendingHistory.statusDue'),
  skipped: () => t('spendingHistory.statusSkipped'),
  // Not shown: the history ends today.
  upcoming: () => t('spendingHistory.statusEstimated'),
};

/** Every charge in the month picked on the chart. */
export function MonthDetail({
  month,
  currency,
  onOpen,
}: {
  month: HistoryMonth;
  currency: string;
  onOpen: (subscriptionId: string) => void;
}) {
  const { colors } = useTheme();
  return (
    <Section
      title={monthLabel(month.year, month.month, 'long')}
      right={
        <Text style={[styles.total, { color: colors.text }]} testID="historyMonthTotal">
          {formatMoney(month.total, currency)}
        </Text>
      }
      testID="historyMonth"
    >
      {month.charges.length === 0 ? (
        <Text style={[styles.empty, { color: colors.secondaryText }]}>
          {t('spendingHistory.monthEmpty')}
        </Text>
      ) : (
        <View style={styles.list}>
          {month.charges.map((c) => {
            const skipped = c.status === 'skipped';
            const statusColor =
              c.status === 'paid'
                ? colors.positive
                : skipped
                  ? colors.secondaryText
                  : colors.warning;
            return (
              <Pressable
                key={`${c.subscriptionId}-${c.day}`}
                onPress={() => onOpen(c.subscriptionId)}
                style={styles.row}
                accessibilityRole="button"
                testID={`historyCharge_${c.subscriptionId}_${c.day}`}
              >
                <ServiceLogo
                  serviceName={c.serviceName}
                  domain={getServiceDomain(c.serviceName)}
                  size={36}
                />
                <View style={styles.body}>
                  <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
                    {c.serviceName}
                  </Text>
                  <Text style={[styles.meta, { color: colors.secondaryText }]}>
                    {dayLabel(c.date)}
                  </Text>
                </View>
                <View style={styles.right}>
                  <Text
                    style={[
                      styles.amount,
                      { color: skipped ? colors.secondaryText : colors.text },
                      skipped && styles.struck,
                    ]}
                  >
                    {formatMoney(
                      skipped ? convertCurrency(c.amount, c.currency, currency) : c.value,
                      currency
                    )}
                  </Text>
                  <Text style={[styles.status, { color: statusColor }]}>
                    {STATUS_LABEL[c.status]()}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      )}
    </Section>
  );
}

const styles = StyleSheet.create({
  total: { fontSize: FONT_SIZE.lg, fontFamily: FONT_FAMILY.bold },
  empty: { fontSize: FONT_SIZE.md, fontFamily: FONT_FAMILY.medium },
  list: { gap: SPACING.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.control,
  },
  body: { flex: 1, minWidth: 0, gap: 2 },
  name: { fontSize: FONT_SIZE.md, fontFamily: FONT_FAMILY.semiBold },
  meta: { fontSize: FONT_SIZE.sm, fontFamily: FONT_FAMILY.medium },
  right: { alignItems: 'flex-end', gap: 2 },
  amount: { fontSize: FONT_SIZE.md, fontFamily: FONT_FAMILY.bold },
  struck: { textDecorationLine: 'line-through' },
  status: { fontSize: FONT_SIZE.sm, fontFamily: FONT_FAMILY.semiBold },
});
