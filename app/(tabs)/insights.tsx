import { router } from 'expo-router';
import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { useAuth } from '@/src/features/auth/AuthProvider';
import { useCategories } from '@/src/features/subscriptions/hooks';
import {
  useSubscriptionListItems,
  useSubscriptionsQuery,
} from '@/src/features/subscriptions/subscriptionsHooks';
import { SubscriptionCategory } from '@/src/features/subscriptions/types';
import { CategoryBreakdown, type CategoryRow } from '@/src/features/insights/CategoryBreakdown';
import { Highlights } from '@/src/features/insights/Highlights';
import { insightHighlights } from '@/src/features/insights/insightHighlights';
import { SpendingSummaryCard } from '@/src/features/insights/SpendingSummaryCard';
import { spendingSummary } from '@/src/features/insights/spendingSummary';
import { paidBetween } from '@/src/features/spendingHistory/history';
import {
  budgetStatus,
  categoryKeyResolver,
  CUSTOM_CATEGORY_KEY_PREFIX,
  NO_BUDGETS,
} from '@/src/features/budgets/budgets';
import { ArrowRight01Icon, ChartBarLineIcon } from '@hugeicons/core-free-icons';

import { PremiumBadge } from '@/src/components/ui/PremiumBadge';
import { AppIcon } from '@/src/components/ui/AppIcon';
import { useDayKey } from '@/src/hooks/useDayKey';
import { t } from '@/src/i18n';

export default function InsightsScreen() {
  const { isPremium, settings } = useAuth();
  const budgets = settings.budgets ?? NO_BUDGETS;
  const { colors } = useTheme();

  const subscriptionsQuery = useSubscriptionsQuery();
  const items = useSubscriptionListItems(subscriptionsQuery.data);
  const subs = useMemo(() => subscriptionsQuery.data ?? [], [subscriptionsQuery.data]);
  const { customCategories } = useCategories();
  const currency = settings.currency ?? 'USD';

  // Costs and categories are what the subscriptions cost from today on (see
  // spendingSummary), so the card and the By category list always agree.
  // "Paid in the last 12 months" is the one look back: the trailing 12-month
  // window (inclusive of today, exclusive of the same date last year),
  // counted like Spending History (paidBetween): logged payments on the day
  // paid, estimates for the rest, each at the price in effect then.
  // Tabs stay mounted: moves on at midnight, on focus and back from the background.
  const dayKey = useDayKey();
  const range = useMemo(() => {
    const endDate = new Date(dayKey);
    endDate.setHours(23, 59, 59, 999);
    const startDate = new Date(endDate);
    startDate.setFullYear(startDate.getFullYear() - 1);
    startDate.setDate(startDate.getDate() + 1);
    startDate.setHours(0, 0, 0, 0);
    return { startDate, endDate };
  }, [dayKey]);

  // dayKey moves "today" on.
  const summary = useMemo(
    () => spendingSummary(subs, currency, new Date(dayKey)),
    [subs, currency, dayKey]
  );

  const insights = useMemo(() => {
    const paidLast12Months = paidBetween(
      subs,
      range.startDate,
      range.endDate,
      currency,
      new Date(dayKey)
    );

    // Categories that cost nothing are left out, unless they have a budget.
    const categoryRows: CategoryRow[] = summary.byCategory.map((c) => ({
      category: c.category as SubscriptionCategory,
      monthlyTotal: c.monthly,
      share: c.share,
      subscriptions: c.subscriptions,
      customColor: customCategories.find((custom) => custom.name === c.category)?.color,
    }));
    // Category budgets (premium) measure monthly cost; budgeted categories
    // are shown even without recent spending so their budget stays visible.
    if (isPremium && Object.keys(budgets.categories).length) {
      // Budget keys: custom categories by id (see categoryKeyResolver).
      const status = budgetStatus(
        items,
        { overall: null, categories: budgets.categories },
        currency,
        categoryKeyResolver(customCategories)
      );
      for (const [key, line] of Object.entries(status.categories)) {
        const name =
          status.nameByKey[key] ??
          (key.startsWith(CUSTOM_CATEGORY_KEY_PREFIX)
            ? customCategories.find((c) => CUSTOM_CATEGORY_KEY_PREFIX + c.id === key)?.name
            : key);
        if (!name) continue; // budget left over from a deleted category
        const row = categoryRows.find((r) => r.category === name);
        if (row) row.budget = line;
        else
          categoryRows.push({
            category: name,
            monthlyTotal: 0,
            share: 0,
            subscriptions: [],
            customColor: customCategories.find((custom) => custom.name === name)?.color,
            budget: line,
          });
      }
    }
    categoryRows.sort((a, b) => b.monthlyTotal - a.monthlyTotal);

    const highlights = insightHighlights(subs, items, summary.monthly, currency, new Date(dayKey));

    return { paidLast12Months, categoryRows, highlights };
  }, [
    items,
    subs,
    range,
    dayKey,
    summary,
    customCategories,
    currency,
    isPremium,
    budgets.categories,
  ]);

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
      edges={['top']}
      testID="insightsScreen"
    >
      {/* Header */}
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>{t('insights.title')}</Text>
        <Text style={[styles.headerSubtitle, { color: colors.secondaryText }]}>
          {t('insights.subtitle')}
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.content} testID="insightsScroll">
        <SpendingSummaryCard
          summary={summary}
          paidLast12Months={insights.paidLast12Months}
          currency={currency}
          loading={subscriptionsQuery.isLoading}
        />

        <Highlights
          highlights={insights.highlights}
          hasSubscriptions={items.length > 0}
          currency={currency}
        />

        <CategoryBreakdown rows={insights.categoryRows} currency={currency} />

        {/* View Detailed Report Button - Premium Feature */}
        <Pressable
          style={[
            styles.detailedReportButton,
            { backgroundColor: colors.card },
            !isPremium && styles.detailedReportLocked,
          ]}
          onPress={() => {
            if (isPremium) {
              router.push('/(tabs)/(home)/spending-history');
            } else {
              router.push('/paywall');
            }
          }}
          testID="viewDetailedReportButton"
        >
          <View style={styles.detailedReportLeft}>
            <View style={[styles.detailedReportIcon, { backgroundColor: colors.badgeBackground }]}>
              <AppIcon
                icon={ChartBarLineIcon}
                color={colors.primary}
                size={24}
                fill={colors.primary}
              />
            </View>
            <View>
              <View style={styles.detailedReportTitleRow}>
                <Text style={[styles.detailedReportTitle, { color: colors.text }]}>
                  {t('insights.detailedReport')}
                </Text>
                {!isPremium && <PremiumBadge size="sm" />}
              </View>
              <Text style={[styles.detailedReportSubtitle, { color: colors.secondaryText }]}>
                {t('insights.detailedReportHint')}
              </Text>
            </View>
          </View>
          {isPremium && <AppIcon icon={ArrowRight01Icon} color={colors.secondaryText} size={20} />}
        </Pressable>

        <View style={styles.footerSpace} />
      </ScrollView>
    </SafeAreaView>
  );
}


const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.md,
  },
  headerTitle: {
    fontSize: FONT_SIZE.xxl,
    fontFamily: FONT_FAMILY.bold,
    letterSpacing: -0.4,
  },
  headerSubtitle: {
    fontSize: FONT_SIZE.md,
    fontFamily: FONT_FAMILY.medium,
    marginTop: 2,
  },
  content: {
    padding: SPACING.lg,
    paddingBottom: 28,
    gap: SPACING.lg,
  },

  footerSpace: {
    height: 20,
  },
  detailedReportButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: SPACING.lg,
    borderRadius: BORDER_RADIUS.control,
    gap: SPACING.md,
  },
  detailedReportLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    flex: 1,
    minWidth: 0,
  },
  detailedReportIcon: {
    width: 44,
    height: 44,
    borderRadius: BORDER_RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailedReportTitle: {
    flexShrink: 1,
    fontSize: FONT_SIZE.lg,
    fontFamily: FONT_FAMILY.bold,
  },
  detailedReportSubtitle: {
    fontSize: FONT_SIZE.md,
    fontFamily: FONT_FAMILY.medium,
    marginTop: 2,
  },
  detailedReportTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  detailedReportLocked: {
    opacity: 0.6,
  },
});
