import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { getCategoryColors } from '@/constants/colors';
import { ServiceLogo } from '@/src/components/ServiceLogo';
import { CategoryBadge } from '@/src/components/ui/CategoryBadge';
import { getServiceDomain } from '@/src/constants/services';
import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import type { SubscriptionCategory } from '@/src/features/subscriptions/types';
import { t } from '@/src/i18n';
import { formatMoney } from '@/src/utils/formatMoney';
import type { CategoryTotal, SubscriptionTotal } from './history';
import { percentLabel, Section, ShowMore } from './parts';

const FIRST_SHOWN = 5;

function Track({ share, color }: { share: number; color: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.track, { backgroundColor: colors.cardAlt }]}>
      <View
        style={[
          styles.fill,
          { width: `${Math.max(0, Math.min(1, share)) * 100}%`, backgroundColor: color },
        ]}
      />
    </View>
  );
}

/** Where the money went: subscriptions by what they cost in the period. */
export function BySubscription({
  rows,
  currency,
  onOpen,
}: {
  rows: SubscriptionTotal[];
  currency: string;
  onOpen: (subscriptionId: string) => void;
}) {
  const { colors } = useTheme();
  const [expanded, setExpanded] = useState(false);
  if (rows.length === 0) return null;
  const shown = expanded ? rows : rows.slice(0, FIRST_SHOWN);

  return (
    <Section title={t('spendingHistory.bySubscription')} testID="historyBySubscription">
      <View style={styles.list}>
        {shown.map((row) => (
          <Pressable
            key={row.subscriptionId}
            onPress={() => onOpen(row.subscriptionId)}
            style={styles.item}
            accessibilityRole="button"
            testID={`historySubscription_${row.subscriptionId}`}
          >
            <View style={styles.row}>
              <ServiceLogo
                serviceName={row.serviceName}
                domain={getServiceDomain(row.serviceName)}
                size={36}
              />
              <View style={styles.body}>
                <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
                  {row.serviceName}
                </Text>
                <Text style={[styles.meta, { color: colors.secondaryText }]}>
                  {t('spendingHistory.chargeCount', { count: row.count })} ·{' '}
                  {percentLabel(row.share)}
                </Text>
              </View>
              <Text style={[styles.amount, { color: colors.text }]}>
                {formatMoney(row.total, currency)}
              </Text>
            </View>
            <Track share={row.share} color={colors.primary} />
          </Pressable>
        ))}
      </View>
      {rows.length > FIRST_SHOWN && (
        <ShowMore
          expanded={expanded}
          count={rows.length}
          onPress={() => setExpanded((v) => !v)}
          testID="historyBySubscriptionMore"
        />
      )}
    </Section>
  );
}

/** Categories by what they cost; tapping one shows only its spending. */
export function ByCategory({
  rows,
  selected,
  onSelect,
  currency,
  colorOf,
}: {
  rows: CategoryTotal[];
  selected: string | null;
  onSelect: (category: string | null) => void;
  currency: string;
  /** A custom category's own colour. */
  colorOf: (category: string) => string | undefined;
}) {
  const { colors } = useTheme();
  if (rows.length < 2 && selected === null) return null;

  return (
    <Section
      title={t('spendingHistory.byCategory')}
      hint={t('spendingHistory.categoryHint')}
      testID="historyByCategory"
    >
      <View style={styles.list}>
        {rows.map((row) => {
          const isSelected = row.category === selected;
          const color = getCategoryColors(row.category, colorOf(row.category)).text;
          return (
            <Pressable
              key={row.category}
              onPress={() => onSelect(isSelected ? null : row.category)}
              style={[
                styles.item,
                styles.categoryItem,
                isSelected && { backgroundColor: colors.selectedBackground },
              ]}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              testID={`historyCategory_${row.category}`}
            >
              <View style={styles.row}>
                <View style={styles.body}>
                  <CategoryBadge
                    category={row.category as SubscriptionCategory}
                    customColor={colorOf(row.category)}
                    size="md"
                  />
                </View>
                <Text style={[styles.meta, { color: colors.secondaryText }]}>
                  {percentLabel(row.share)}
                </Text>
                <Text style={[styles.amount, { color: colors.text }]}>
                  {formatMoney(row.total, currency)}
                </Text>
              </View>
              <Track share={row.share} color={color} />
            </Pressable>
          );
        })}
      </View>
    </Section>
  );
}

const styles = StyleSheet.create({
  list: { gap: SPACING.md },
  item: { gap: SPACING.sm },
  categoryItem: {
    padding: SPACING.sm,
    marginHorizontal: -SPACING.sm,
    borderRadius: BORDER_RADIUS.control,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  body: { flex: 1, minWidth: 0, gap: 2, alignItems: 'flex-start' },
  name: { fontSize: FONT_SIZE.md, fontFamily: FONT_FAMILY.semiBold },
  meta: { fontSize: FONT_SIZE.sm, fontFamily: FONT_FAMILY.medium },
  amount: { fontSize: FONT_SIZE.md, fontFamily: FONT_FAMILY.bold },
  track: { height: 6, borderRadius: BORDER_RADIUS.round, overflow: 'hidden' },
  fill: { height: 6, borderRadius: BORDER_RADIUS.round },
});
