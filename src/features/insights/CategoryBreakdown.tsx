import { ArrowDown01Icon, ArrowRight01Icon, ArrowUp01Icon } from '@hugeicons/core-free-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { getCategoryColors } from '@/constants/colors';
import { AppIcon } from '@/src/components/ui/AppIcon';
import { CategoryBadge } from '@/src/components/ui/CategoryBadge';
import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { describeBudget } from '@/src/features/budgets/BudgetMeter';
import type { BudgetLine } from '@/src/features/budgets/budgets';
import { percentLabel } from '@/src/features/spendingHistory/parts';
import type { SubscriptionCategory } from '@/src/features/subscriptions/types';
import { t } from '@/src/i18n';
import { formatMoney } from '@/src/utils/formatMoney';
import type { CategoryCost } from './spendingSummary';

const INITIAL_CATEGORIES_SHOWN = 5;

export interface CategoryRow {
  category: SubscriptionCategory;
  monthlyTotal: number;
  share: number;
  subscriptions: CategoryCost['subscriptions'];
  customColor?: string;
  /** Category budget status (premium, only when a budget is set). */
  budget?: BudgetLine;
}

/**
 * What each category costs a month, largest first: the top five, then the
 * rest on request. Tapping a category lists its subscriptions in place.
 */
export function CategoryBreakdown({ rows, currency }: { rows: CategoryRow[]; currency: string }) {
  const { colors } = useTheme();
  const [expanded, setExpanded] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  const hasMore = rows.length > INITIAL_CATEGORIES_SHOWN;
  const visible = expanded ? rows : rows.slice(0, INITIAL_CATEGORIES_SHOWN);

  return (
    <View style={[styles.card, { backgroundColor: colors.card }]}>
      <Text style={[styles.title, { color: colors.text }]}>{t('insights.byCategory')}</Text>
      {rows.length === 0 ? (
        <Text style={[styles.empty, { color: colors.secondaryText }]}>—</Text>
      ) : (
        <View style={styles.bars} testID="insightsCategoryBreakdown">
          {visible.map((row) => {
            const tappable = row.subscriptions.length > 0;
            const isOpen = tappable && open === row.category;
            const barColor = getCategoryColors(row.category, row.customColor).text;
            return (
              <View key={row.category} style={styles.rowWrap}>
                <Pressable
                  onPress={() => setOpen(isOpen ? null : row.category)}
                  disabled={!tappable}
                  accessibilityRole={tappable ? 'button' : undefined}
                  accessibilityState={tappable ? { expanded: isOpen } : undefined}
                  style={styles.row}
                  testID={`insightsCategory_${row.category}`}
                >
                  <View style={styles.rowTop}>
                    <CategoryBadge
                      category={row.category}
                      customColor={row.customColor}
                      size="md"
                    />
                    <Text style={[styles.value, { color: colors.text }]}>
                      {formatMoney(row.monthlyTotal, currency)}
                    </Text>
                    {tappable && (
                      <AppIcon
                        icon={isOpen ? ArrowUp01Icon : ArrowDown01Icon}
                        color={colors.secondaryText}
                        size={16}
                      />
                    )}
                  </View>
                  <View style={[styles.track, { backgroundColor: colors.cardAlt }]}>
                    <View
                      style={[
                        styles.fill,
                        {
                          width: `${Math.max(0, Math.min(1, row.share)) * 100}%`,
                          backgroundColor: barColor,
                        },
                      ]}
                    />
                  </View>
                  {tappable && (
                    <Text style={[styles.meta, { color: colors.secondaryText }]}>
                      {t('insights.categoryMeta', {
                        count: row.subscriptions.length,
                        share: percentLabel(row.share),
                      })}
                    </Text>
                  )}
                  {row.budget && (
                    <Text
                      style={[
                        styles.meta,
                        {
                          color:
                            row.budget.state === 'over'
                              ? colors.negative
                              : row.budget.state === 'near'
                                ? colors.warning
                                : colors.secondaryText,
                        },
                      ]}
                      testID={`insightsCategoryBudget_${row.category}`}
                    >
                      {t('insights.monthlyCost', { budget: describeBudget(row.budget, currency) })}
                    </Text>
                  )}
                </Pressable>

                {isOpen && (
                  <View
                    style={[styles.subs, { borderColor: colors.border }]}
                    testID={`insightsCategorySubs_${row.category}`}
                  >
                    {row.subscriptions.map((sub) => (
                      <Pressable
                        key={sub.id}
                        onPress={() =>
                          router.push({
                            pathname: '/(tabs)/(home)/subscription-details',
                            params: { id: sub.id },
                          })
                        }
                        accessibilityRole="button"
                        style={styles.sub}
                        testID={`insightsCategorySub_${sub.id}`}
                      >
                        <Text style={[styles.subName, { color: colors.text }]} numberOfLines={1}>
                          {sub.serviceName}
                        </Text>
                        <Text style={[styles.subValue, { color: colors.secondaryText }]}>
                          {t('insights.perMonth', { amount: formatMoney(sub.monthly, currency) })}
                        </Text>
                        <AppIcon icon={ArrowRight01Icon} color={colors.secondaryText} size={16} />
                      </Pressable>
                    ))}
                  </View>
                )}
              </View>
            );
          })}
        </View>
      )}

      {hasMore && (
        <Pressable
          onPress={() => setExpanded(!expanded)}
          style={styles.more}
          accessibilityRole="button"
          testID="insightsCategoryExpand"
        >
          <Text style={[styles.moreText, { color: colors.primary }]}>
            {expanded ? t('insights.showLess') : t('insights.showAll', { count: rows.length })}
          </Text>
          <AppIcon
            icon={expanded ? ArrowUp01Icon : ArrowDown01Icon}
            color={colors.primary}
            size={16}
          />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: BORDER_RADIUS.surface,
    padding: SPACING.xl,
    shadowColor: 'rgba(15,23,42,0.12)',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    gap: SPACING.lg,
  },
  title: { fontSize: FONT_SIZE.xl, fontFamily: FONT_FAMILY.bold, letterSpacing: -0.3 },
  empty: { fontSize: FONT_SIZE.md, lineHeight: 20 },
  bars: { gap: SPACING.lg },
  rowWrap: { gap: SPACING.sm },
  row: { gap: SPACING.sm },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  value: {
    flex: 1,
    textAlign: 'right',
    fontSize: FONT_SIZE.md,
    fontFamily: FONT_FAMILY.bold,
    letterSpacing: -0.1,
  },
  track: { height: 12, borderRadius: BORDER_RADIUS.round, overflow: 'hidden' },
  fill: { height: 12, borderRadius: BORDER_RADIUS.round },
  meta: { fontSize: FONT_SIZE.sm, fontFamily: FONT_FAMILY.medium },
  subs: { borderLeftWidth: 2, marginLeft: SPACING.xs, paddingLeft: SPACING.md },
  sub: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingVertical: SPACING.sm,
  },
  subName: { flex: 1, fontSize: FONT_SIZE.md, fontFamily: FONT_FAMILY.semiBold },
  subValue: { fontSize: FONT_SIZE.sm, fontFamily: FONT_FAMILY.medium },
  more: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.xs,
    paddingVertical: SPACING.md,
    marginTop: SPACING.sm,
  },
  moreText: { fontSize: FONT_SIZE.md, fontFamily: FONT_FAMILY.semiBold },
});
