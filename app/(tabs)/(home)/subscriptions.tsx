import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, Stack } from 'expo-router';
import {
  Add01Icon,
  AddCircleIcon,
  ArrowDown01Icon,
  ArrowUp01Icon,
  CancelCircleIcon,
  CrownIcon,
  GridViewIcon,
  ListViewIcon,
  Search01Icon,
  SlidersHorizontalIcon,
  SortByUpIcon,
  SortDescendingIcon,
  Tick02Icon,
} from '@hugeicons/core-free-icons';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AppColors } from '@/constants/colors';
import { ServiceLogo } from '@/src/components/ServiceLogo';
import { Button } from '@/src/components/ui/Button';
import { CategoryBadge } from '@/src/components/ui/CategoryBadge';
import { SplitBadge } from '@/src/components/ui/SplitBadge';
import { TrialBadge } from '@/src/components/ui/TrialBadge';
import { BudgetMeter } from '@/src/features/budgets/BudgetMeter';
import { budgetStatus, NO_BUDGETS } from '@/src/features/budgets/budgets';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { SubscriptionSkeletons } from '@/src/components/ui/SubscriptionSkeleton';
import { usePendingDraftItems } from '@/src/features/onboarding/importStatus';
import { AppIcon } from '@/src/components/ui/AppIcon';
import { HORIZONTAL_SCROLL_PROPS } from '@/src/components/ui/horizontalScrollProps';
import { getServiceDomain } from '@/src/constants/services';
import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SEARCH_TEXT, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { useAuth } from '@/src/features/auth/AuthProvider';
import { useRemoteConfig } from '@/src/features/config/useRemoteConfig';
import { useCategories } from '@/src/features/subscriptions/hooks';
import {
  useSubscriptionListItems,
  useSubscriptionsQuery,
} from '@/src/features/subscriptions/subscriptionsHooks';
import { listItemEndState } from '@/src/features/subscriptions/cancellation';
import { TRIAL_URGENT_DAYS } from '@/src/features/subscriptions/subscriptionsUtils';
import { SubscriptionCategory } from '@/src/features/subscriptions/types';
import { remainingThisMonth } from '@/src/features/calendar/calendarData';
import { SpendingCard } from '@/src/features/trend/SpendingCard';
import { monthlyTrend } from '@/src/features/trend/trend';
import { DuplicateGroupsNotice } from '@/src/features/duplicates/DuplicateGroupsNotice';
import { useDuplicateGroups } from '@/src/features/duplicates/useDuplicateGroups';
import { matchesSearch } from '@/src/features/duplicates/duplicates';
import { StillUsingCard } from '@/src/features/stillUsing/StillUsingCard';
import { useStillUsing } from '@/src/features/stillUsing/useStillUsing';
import { useDayKey } from '@/src/hooks/useDayKey';
import { formatMoney } from '@/src/utils/formatMoney';
import { appLocale, t } from '@/src/i18n';
import type { SubscriptionListItem } from '@/src/features/subscriptions/types';
import { categoryLabel } from '@/src/i18n/labels';

const VIEW_MODE_STORAGE_KEY = '@recurr/subscriptions_view_mode';
const BUDGET_HINT_DISMISSED_KEY = '@recurr/budget_hint_dismissed';

type FilterChip = SubscriptionCategory | 'All';
type SortOption = 'Date' | 'CostAsc' | 'CostDesc' | 'Name';
type ViewMode = 'list' | 'grid';

/** Screen-reader price: your share, and the full bill when the cost is split. */
function amountLabel(item: SubscriptionListItem): string {
  const share = formatMoney(item.myAmount, item.currency);
  return item.split
    ? t('split.cardA11y', { share, total: formatMoney(item.amount, item.currency) })
    : share;
}

export default function SubscriptionsHomeScreen() {
  const { isPremium, settings } = useAuth();
  const { freeTierLimit, loading: configLoading } = useRemoteConfig();
  const { colors } = useTheme();
  const { allCategories } = useCategories();

  const subscriptionsQuery = useSubscriptionsQuery();
  const items = useSubscriptionListItems(subscriptionsQuery.data);

  const [filter, setFilter] = useState<FilterChip>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('Date');
  const [showSortMenu, setShowSortMenu] = useState(false);
  const pendingDraftItems = usePendingDraftItems();
  const [viewMode, setViewMode] = useState<ViewMode>('list');

  // Load saved view mode on mount
  useEffect(() => {
    AsyncStorage.getItem(VIEW_MODE_STORAGE_KEY)
      .then((saved) => {
        if (saved === 'list' || saved === 'grid') {
          setViewMode(saved);
        }
      })
      .catch((err) => {
        console.warn('[subscriptions] Failed to load view mode preference:', err);
      });
  }, []);

  const toggleViewMode = useCallback(() => {
    const newMode = viewMode === 'list' ? 'grid' : 'list';
    setViewMode(newMode);
    AsyncStorage.setItem(VIEW_MODE_STORAGE_KEY, newMode).catch((err) => {
      console.warn('[subscriptions] Failed to save view mode preference:', err);
    });
  }, [viewMode]);

  const filteredItems = useMemo(() => {
    let result = items;

    // 1. Filter by Category
    if (filter !== 'All') {
      result = result.filter((i) => i.category === filter);
    }

    // 2. Filter by Search Query
    if (searchQuery.trim()) {
      result = result.filter((i) => matchesSearch(i.serviceName, searchQuery));
    }

    // 3. Sort
    result = result.sort((a, b) => {
      switch (sortBy) {
        case 'Date':
          // Sort by days until billing (active upcoming first)
          return a.nextBillingInDays - b.nextBillingInDays;
        case 'CostAsc':
          return a.monthlyEquivalent - b.monthlyEquivalent;
        case 'CostDesc':
          return b.monthlyEquivalent - a.monthlyEquivalent;
        case 'Name':
          return a.serviceName.localeCompare(b.serviceName);
        default:
          return 0;
      }
    });

    return result;
  }, [filter, items, searchQuery, sortBy]);

  // Onboarding's subscriptions on their way take their places in the limit
  // too, so adding by hand meanwhile can't go over it.
  const atFreeLimit = useMemo(() => {
    if (isPremium || configLoading) return false;
    return items.length + pendingDraftItems >= freeTierLimit;
  }, [isPremium, items.length, pendingDraftItems, freeTierLimit, configLoading]);

  // The card's figures come from the Calendar's month totals.
  const today = useDayKey();
  const subscriptionsDueThisMonth = useMemo(
    () => [
      ...new Set(
        remainingThisMonth(subscriptionsQuery.data ?? [], new Date(today)).map(
          (c) => c.subscriptionId
        )
      ),
    ],
    [subscriptionsQuery.data, today]
  );
  const trend = useMemo(
    () => monthlyTrend(subscriptionsQuery.data ?? [], settings.currency, new Date(today)),
    [subscriptionsQuery.data, today, settings.currency]
  );

  // Monthly budget (overall). Measures monthly cost, not "due this month".
  const budgets = settings.budgets ?? NO_BUDGETS;
  const overallBudget = useMemo(
    () =>
      budgets.overall !== null
        ? budgetStatus(items, { overall: budgets.overall, categories: {} }, settings.currency)
            .overall
        : null,
    [budgets.overall, items, settings.currency]
  );
  const [budgetHintDismissed, setBudgetHintDismissed] = useState(true);
  useEffect(() => {
    AsyncStorage.getItem(BUDGET_HINT_DISMISSED_KEY)
      .then((v) => setBudgetHintDismissed(v === '1'))
      .catch(() => {});
  }, []);
  const dismissBudgetHint = useCallback(() => {
    setBudgetHintDismissed(true);
    AsyncStorage.setItem(BUDGET_HINT_DISMISSED_KEY, '1').catch(() => {});
  }, []);

  // Possible duplicates: Review narrows the list to that service.
  const { visible: duplicateGroups, keepBoth } = useDuplicateGroups(subscriptionsQuery.data, today);
  const { checks: stillUsing, answer: answerStillUsing } = useStillUsing(
    subscriptionsQuery.data,
    today
  );
  const stillUsingNo = useCallback(
    (id: string) => {
      answerStillUsing(id, 'no');
      // Its details hold How to cancel and "I cancelled this subscription".
      router.push({ pathname: '/(tabs)/(home)/subscription-details', params: { id } });
    },
    [answerStillUsing]
  );
  const reviewDuplicate = useCallback((name: string) => {
    setFilter('All');
    setSearchQuery(name);
  }, []);

  const handleAdd = useCallback(() => {
    if (atFreeLimit) {
      router.push('/paywall');
      return;
    }
    if (__DEV__) console.log('[editor timing] add pressed', Math.round(performance.now()));
    router.push('/(tabs)/(home)/subscription-editor');
  }, [atFreeLimit]);

  const headerRight = useCallback(() => {
    return (
      <Pressable
        onPress={handleAdd}
        style={styles.headerButton}
        accessibilityLabel={t('home.addSubscription')}
        testID="subscriptionsHeaderAdd"
      >
        <AppIcon icon={Add01Icon} color={colors.tint} size={20} />
      </Pressable>
    );
  }, [handleAdd, colors]);

  // Short on purpose: it shares a line with the badges. For trials the next
  // charge is the trial end (startDate = trialEndsAt); the TRIAL badge says so.
  const getBillingText = useCallback((isPaused: boolean, daysUntilBilling: number): string => {
    if (isPaused) return t('home.paused');
    if (daysUntilBilling === 0) return t('home.today');
    if (daysUntilBilling === 1) return t('home.tomorrow');
    return t('home.inDays', { count: daysUntilBilling });
  }, []);

  /** Paused -> warning, trial ending soon -> warning, otherwise muted. */
  const getBillingColor = useCallback(
    (isPaused: boolean, daysUntilBilling: number, isOnTrial: boolean) =>
      isPaused || (isOnTrial && daysUntilBilling <= TRIAL_URGENT_DAYS)
        ? colors.warning
        : colors.secondaryText,
    [colors]
  );

  /** Card status line: cancelled/ended first, otherwise paused/trial/billing. */
  const getCardStatus = useCallback(
    (item: (typeof filteredItems)[number]) => {
      const end = listItemEndState(item);
      if (end.kind === 'ended') {
        return { text: t('home.ended'), color: colors.secondaryText, dim: true, showTrial: false };
      }
      if (end.kind === 'cancelled') {
        return {
          text: t('home.until', { date: formatShortDate(end.accessUntil.toISOString()) }),
          color: colors.warning,
          dim: false,
          showTrial: false,
        };
      }
      const daysUntilBilling = Math.max(0, item.nextBillingInDays);
      const isPaused = item.status === 'Paused';
      const isOnTrial = item.isOnTrial && !isPaused;
      return {
        text: getBillingText(isPaused, daysUntilBilling),
        color: getBillingColor(isPaused, daysUntilBilling, isOnTrial),
        dim: isPaused,
        showTrial: isOnTrial,
      };
    },
    [colors, getBillingColor, getBillingText]
  );

  const renderListItem = useCallback(
    ({ item }: { item: (typeof filteredItems)[number] }) => {
      const status = getCardStatus(item);
      const isPaused = status.dim;
      const isOnTrial = status.showTrial;
      const billingText = status.text;
      const billingColor = status.color;
      const trialUrgent = isOnTrial && Math.max(0, item.nextBillingInDays) <= TRIAL_URGENT_DAYS;

      return (
        <Pressable
          onPress={() =>
            router.push({
              pathname: '/(tabs)/(home)/subscription-details',
              params: { id: item.id },
            })
          }
          style={[styles.row, { backgroundColor: colors.card, opacity: isPaused ? 0.6 : 1 }]}
          testID={`subscriptionRow_${item.id}`}
        >
          <ServiceLogo
            serviceName={item.serviceName}
            domain={getServiceDomain(item.serviceName)}
            size={52}
          />

          {/* Two rows that each split their own width, so the badges and
              the billing text can never crowd or overlap each other. */}
          <View style={styles.rowBody}>
            <View style={styles.rowLine}>
              <Text style={[styles.rowTitle, { color: colors.text }]} numberOfLines={1}>
                {item.serviceName}
              </Text>
              <Text
                style={[styles.rowAmount, { color: colors.text }]}
                numberOfLines={1}
                accessibilityLabel={amountLabel(item)}
              >
                {formatMoney(item.myAmount, item.currency)}
              </Text>
            </View>
            <View style={styles.rowLine}>
              <View style={styles.badgeRow}>
                <CategoryBadge category={item.category} size="sm" style={styles.badgeShrink} />
                {isOnTrial && <TrialBadge urgent={trialUrgent} />}
                {item.split && <SplitBadge people={item.split.people} />}
              </View>
              <Text style={[styles.rowBillingDate, { color: billingColor }]} numberOfLines={1}>
                {billingText}
              </Text>
            </View>
          </View>
        </Pressable>
      );
    },
    [colors, getCardStatus]
  );

  const renderGridItem = useCallback(
    ({ item }: { item: (typeof filteredItems)[number] }) => {
      const status = getCardStatus(item);
      const isPaused = status.dim;
      const isOnTrial = status.showTrial;
      const billingText = status.text;
      const billingColor = status.color;
      const trialUrgent = isOnTrial && Math.max(0, item.nextBillingInDays) <= TRIAL_URGENT_DAYS;

      return (
        <Pressable
          onPress={() =>
            router.push({
              pathname: '/(tabs)/(home)/subscription-details',
              params: { id: item.id },
            })
          }
          style={[styles.gridCard, { backgroundColor: colors.card, opacity: isPaused ? 0.6 : 1 }]}
          testID={`subscriptionGridItem_${item.id}`}
        >
          <ServiceLogo
            serviceName={item.serviceName}
            domain={getServiceDomain(item.serviceName)}
            size={40}
          />

          <Text style={[styles.gridCardTitle, { color: colors.text }]} numberOfLines={1}>
            {item.serviceName}
          </Text>

          <View style={styles.gridBadgeRow}>
            <CategoryBadge category={item.category} size="sm" style={styles.badgeShrink} />
            {isOnTrial && <TrialBadge urgent={trialUrgent} />}
            {item.split && <SplitBadge people={item.split.people} />}
          </View>

          <Text
            style={[styles.gridCardPrice, { color: colors.text }]}
            accessibilityLabel={amountLabel(item)}
          >
            {formatMoney(item.myAmount, item.currency)}
          </Text>
          {item.split && (
            <Text
              style={[styles.gridCardDate, { color: colors.secondaryText }]}
              numberOfLines={1}
              importantForAccessibility="no"
            >
              {t('split.ofTotal', { total: formatMoney(item.amount, item.currency) })}
            </Text>
          )}

          <Text style={[styles.gridCardDate, { color: billingColor }]} numberOfLines={2}>
            {billingText}
          </Text>
        </Pressable>
      );
    },
    [colors, getCardStatus]
  );

  // Ended subscriptions (past their end date) go in a collapsed section at
  // the bottom; cancelled ones with access left stay in the main list.
  const { currentItems, endedItems } = useMemo(() => {
    const current: typeof filteredItems = [];
    const ended: typeof filteredItems = [];
    for (const item of filteredItems) {
      (listItemEndState(item).kind === 'ended' ? ended : current).push(item);
    }
    return { currentItems: current, endedItems: ended };
  }, [filteredItems]);
  const [showEnded, setShowEnded] = useState(false);

  const listFooter = useMemo(() => {
    if (!endedItems.length) return null;
    return (
      <View style={styles.endedSection} testID="endedSection">
        <Pressable
          onPress={() => setShowEnded((v) => !v)}
          style={styles.endedHeader}
          testID="endedSectionToggle"
        >
          <Text style={[styles.endedTitle, { color: colors.secondaryText }]}>
            {t('home.endedSection', { count: endedItems.length })}
          </Text>
          <AppIcon
            icon={showEnded ? ArrowUp01Icon : ArrowDown01Icon}
            color={colors.secondaryText}
            size={18}
          />
        </Pressable>
        {showEnded &&
          endedItems.map((item) => (
            <React.Fragment key={item.id}>{renderListItem({ item })}</React.Fragment>
          ))}
      </View>
    );
  }, [colors, endedItems, renderListItem, showEnded]);

  const keyExtractor = useCallback((i: (typeof filteredItems)[number]) => i.id, []);

  const listHeader = useMemo(() => {
    return (
      <View style={styles.top} testID="subscriptionsHeader">
        <SpendingCard
          trend={trend}
          currency={settings.currency}
          activeCount={subscriptionsDueThisMonth.length}
          loading={subscriptionsQuery.isLoading || pendingDraftItems > 0}
          budget={
            overallBudget ? (
              <Pressable
                onPress={() => router.push('/budgets')}
                style={styles.heroBudget}
                testID="homeBudgetMeter"
              >
                <BudgetMeter
                  line={overallBudget}
                  currency={settings.currency}
                  label={t('home.budgetLabel')}
                  onPrimary
                />
              </Pressable>
            ) : !budgetHintDismissed && items.length > 0 ? (
              // A full-width bar split into two big targets, so a tap near
              // the words never falls through to the card and flips it.
              <View style={styles.budgetHintRow} testID="homeBudgetHintRow">
                <Pressable
                  onPress={() => router.push('/budgets')}
                  style={({ pressed }) => [styles.budgetHintLink, pressed && styles.pressed]}
                  accessibilityRole="button"
                  testID="homeBudgetHint"
                >
                  <Text style={styles.budgetHintText}>{t('home.setBudget')}</Text>
                </Pressable>
                <Pressable
                  onPress={dismissBudgetHint}
                  style={({ pressed }) => [styles.budgetHintClose, pressed && styles.pressed]}
                  accessibilityRole="button"
                  accessibilityLabel={t('home.dismissBudgetHint')}
                  testID="homeBudgetHintDismiss"
                >
                  <Text style={styles.budgetHintDismiss}>✕</Text>
                </Pressable>
              </View>
            ) : null
          }
        />

        {!isPremium ? (
          <View style={[styles.limitRow, { backgroundColor: colors.card }]}>
            <Text
              style={[styles.limitText, { color: colors.secondaryText }]}
              testID="freeTierLimitText"
            >
              {configLoading
                ? t('home.checkingLimit')
                : t('home.freeTier', {
                    used: Math.min(items.length, freeTierLimit),
                    limit: freeTierLimit,
                  })}
            </Text>
            {atFreeLimit ? (
              <Pressable
                onPress={() => router.push('/paywall')}
                style={[styles.limitCta, { backgroundColor: colors.badgeBackground }]}
                testID="unlockPremiumCta"
              >
                <Text style={[styles.limitCtaText, { color: colors.tint }]}>
                  {t('home.unlock')}
                </Text>
                <AppIcon icon={CrownIcon} color={colors.tint} size={16} />
              </Pressable>
            ) : null}
          </View>
        ) : null}

        <StillUsingCard
          checks={stillUsing}
          onKeep={(id) => answerStillUsing(id, 'keep')}
          onNotAnymore={stillUsingNo}
          onLater={(id) => answerStillUsing(id, 'later')}
        />

        <DuplicateGroupsNotice
          groups={duplicateGroups}
          onReview={reviewDuplicate}
          onKeepBoth={keepBoth}
        />

        {/* Search and Sort Row */}
        <View style={styles.searchRow}>
          <View
            style={[
              styles.searchInputContainer,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <AppIcon icon={Search01Icon} color={colors.secondaryText} size={18} />
            <TextInput
              style={[styles.searchInput, { color: colors.text }]}
              placeholder={t('home.search')}
              placeholderTextColor={colors.secondaryText}
              // One line: at large text sizes Android wraps the placeholder.
              numberOfLines={1}
              value={searchQuery}
              onChangeText={setSearchQuery}
              returnKeyType="search"
            />
            {searchQuery.length > 0 && (
              <Pressable onPress={() => setSearchQuery('')} hitSlop={24}>
                <AppIcon icon={CancelCircleIcon} color={colors.secondaryText} size={18} />
              </Pressable>
            )}
          </View>

          <Pressable
            onPress={() => setShowSortMenu(!showSortMenu)}
            style={[
              styles.sortButton,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            {sortBy === 'CostAsc' || sortBy === 'Name' ? (
              <AppIcon icon={SortByUpIcon} color={colors.text} size={20} />
            ) : (
              <AppIcon icon={SortDescendingIcon} color={colors.text} size={20} />
            )}
          </Pressable>

          <Pressable
            onPress={toggleViewMode}
            style={[
              styles.sortButton,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
            testID="viewModeToggle"
          >
            {viewMode === 'list' ? (
              <AppIcon icon={GridViewIcon} color={colors.text} size={20} />
            ) : (
              <AppIcon icon={ListViewIcon} color={colors.text} size={20} />
            )}
          </Pressable>
        </View>

        <Modal
          visible={showSortMenu}
          transparent
          animationType="fade"
          onRequestClose={() => setShowSortMenu(false)}
        >
          <Pressable style={styles.modalOverlay} onPress={() => setShowSortMenu(false)}>
            <Pressable
              style={[
                styles.sortMenu,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
              onPress={(e) => e.stopPropagation()}
            >
              <Pressable
                onPress={() => {
                  setSortBy('Date');
                  setShowSortMenu(false);
                }}
                style={styles.sortMenuItem}
              >
                <Text
                  style={[
                    styles.sortMenuText,
                    { color: sortBy === 'Date' ? colors.tint : colors.text },
                  ]}
                >
                  {t('home.sortDate')}
                </Text>
                {sortBy === 'Date' && <AppIcon icon={Tick02Icon} color={colors.tint} size={16} />}
              </Pressable>
              <Pressable
                onPress={() => {
                  setSortBy('CostDesc');
                  setShowSortMenu(false);
                }}
                style={styles.sortMenuItem}
              >
                <Text
                  style={[
                    styles.sortMenuText,
                    { color: sortBy === 'CostDesc' ? colors.tint : colors.text },
                  ]}
                >
                  {t('home.sortCostDesc')}
                </Text>
                {sortBy === 'CostDesc' && (
                  <AppIcon icon={Tick02Icon} color={colors.tint} size={16} />
                )}
              </Pressable>
              <Pressable
                onPress={() => {
                  setSortBy('CostAsc');
                  setShowSortMenu(false);
                }}
                style={styles.sortMenuItem}
              >
                <Text
                  style={[
                    styles.sortMenuText,
                    { color: sortBy === 'CostAsc' ? colors.tint : colors.text },
                  ]}
                >
                  {t('home.sortCostAsc')}
                </Text>
                {sortBy === 'CostAsc' && (
                  <AppIcon icon={Tick02Icon} color={colors.tint} size={16} />
                )}
              </Pressable>
              <Pressable
                onPress={() => {
                  setSortBy('Name');
                  setShowSortMenu(false);
                }}
                style={styles.sortMenuItem}
              >
                <Text
                  style={[
                    styles.sortMenuText,
                    { color: sortBy === 'Name' ? colors.tint : colors.text },
                  ]}
                >
                  {t('home.sortName')}
                </Text>
                {sortBy === 'Name' && <AppIcon icon={Tick02Icon} color={colors.tint} size={16} />}
              </Pressable>
            </Pressable>
          </Pressable>
        </Modal>

        <View style={styles.filters}>
          <View style={styles.filtersLeft}>
            <AppIcon icon={SlidersHorizontalIcon} color={colors.secondaryText} size={16} />
            <Text style={[styles.filtersLabel, { color: colors.secondaryText }]}>
              {t('home.filter')}
            </Text>
          </View>
          <ScrollView
            {...HORIZONTAL_SCROLL_PROPS}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsScrollContent}
          >
            {(['All', ...allCategories] as FilterChip[]).map((chip) => {
              const active = chip === filter;
              return (
                <Pressable
                  key={chip}
                  onPress={() => setFilter(chip)}
                  style={[
                    styles.chip,
                    { backgroundColor: colors.card, borderColor: colors.border },
                    active ? { backgroundColor: colors.tint, borderColor: colors.tint } : null,
                  ]}
                  testID={`filterChip_${chip}`}
                >
                  <Text
                    style={[styles.chipText, active ? { color: '#fff' } : { color: colors.text }]}
                  >
                    {chip === 'All' ? t('home.all') : categoryLabel(chip)}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {subscriptionsQuery.isLoading ? (
          <SubscriptionSkeletons
            count={4}
            mode={viewMode}
            label={t('home.loading')}
            testID="subscriptionsLoading"
          />
        ) : (
          // Onboarding's subscriptions on their way into a new account.
          <SubscriptionSkeletons
            count={pendingDraftItems}
            mode={viewMode}
            label={t('home.loading')}
            testID="subscriptionsArriving"
          />
        )}

        {subscriptionsQuery.isError ? (
          <View style={styles.errorBox} testID="subscriptionsError">
            <Text style={[styles.errorTitle, { color: colors.text }]}>{t('home.loadError')}</Text>
            <Text style={[styles.errorText, { color: colors.secondaryText }]}>
              {t('home.loadErrorHint')}
            </Text>
          </View>
        ) : null}

        {!subscriptionsQuery.isLoading && !pendingDraftItems && filteredItems.length === 0 ? (
          <EmptyState
            icon={
              filter === 'All' && !searchQuery ? (
                <AppIcon icon={AddCircleIcon} color={colors.tint} size={40} />
              ) : (
                <AppIcon icon={CancelCircleIcon} color={colors.tint} size={40} />
              )
            }
            title={filter === 'All' && !searchQuery ? t('home.emptyTitle') : t('home.noMatches')}
            description={
              filter === 'All' && !searchQuery ? t('home.emptyHint') : t('home.noMatchesHint')
            }
            size="md"
            action={
              filter === 'All' && !searchQuery ? (
                <Button
                  size="sm"
                  title={t('home.addSubscriptionButton')}
                  onPress={handleAdd}
                  testID="subscriptionsAddFirst"
                />
              ) : undefined
            }
            testID="subscriptionsEmpty"
          />
        ) : null}
      </View>
    );
  }, [
    atFreeLimit,
    filter,
    handleAdd,
    isPremium,
    items.length,
    settings,
    styles,
    subscriptionsDueThisMonth,
    subscriptionsQuery.isError,
    subscriptionsQuery.isLoading,
    pendingDraftItems,
    filteredItems.length,
    trend,
    colors,
    searchQuery,
    sortBy,
    showSortMenu,
    configLoading,
    freeTierLimit,
    viewMode,
    toggleViewMode,
    allCategories,
    overallBudget,
    budgetHintDismissed,
    dismissBudgetHint,
    duplicateGroups,
    keepBoth,
    reviewDuplicate,
    stillUsing,
    answerStillUsing,
    stillUsingNo,
  ]);

  return (
    <>
      {/* Add lives in the header, the same on Android and iOS. */}
      <Stack.Screen options={{ title: t('home.title'), headerRight }} />

      <View
        style={[styles.container, { backgroundColor: colors.background }]}
        testID="subscriptionsHomeScreen"
      >
        <FlatList
          key={viewMode}
          data={currentItems}
          keyExtractor={keyExtractor}
          renderItem={viewMode === 'grid' ? renderGridItem : renderListItem}
          ListHeaderComponent={listHeader}
          ListFooterComponent={listFooter}
          contentContainerStyle={styles.listContent}
          numColumns={viewMode === 'grid' ? 2 : 1}
          columnWrapperStyle={viewMode === 'grid' ? styles.gridColumnWrapper : undefined}
          refreshControl={
            <RefreshControl
              refreshing={Boolean(subscriptionsQuery.isFetching)}
              onRefresh={() => subscriptionsQuery.refetch()}
              tintColor={colors.tint}
            />
          }
          testID="subscriptionsList"
        />
      </View>
    </>
  );
}

function formatShortDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString(appLocale(), { month: 'short', day: 'numeric' });
  } catch (e) {
    console.log('[subscriptions] formatShortDate failed', e);
    return '—';
  }
}

const shadowColor = 'rgba(15,23,42,0.12)';

const styles = StyleSheet.create({
  headerButton: {
    width: 40,
    height: 40,
    borderRadius: BORDER_RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(79,140,255,0.10)',
  },
  container: {
    flex: 1,
    backgroundColor: AppColors.background,
  },
  listContent: {
    padding: SPACING.lg,
    paddingBottom: 28,
  },
  top: {
    gap: SPACING.lg,
    paddingBottom: SPACING.sm,
  },
  heroBudget: {
    marginTop: SPACING.md,
  },
  pressed: { opacity: 0.7 },
  budgetHintRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    minHeight: 48,
    borderRadius: BORDER_RADIUS.control,
    backgroundColor: 'rgba(255,255,255,0.15)',
    overflow: 'hidden',
  },
  budgetHintLink: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
  },
  budgetHintClose: {
    width: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  budgetHintText: {
    color: '#fff',
    fontSize: FONT_SIZE.md,
    fontFamily: FONT_FAMILY.semiBold,
  },
  budgetHintDismiss: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: FONT_SIZE.lg,
  },
  premiumPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: BORDER_RADIUS.compact,
    paddingHorizontal: SPACING.md,
    paddingVertical: 6,
  },
  premiumPillText: {
    color: '#fff',
    fontFamily: FONT_FAMILY.bold,
    fontSize: FONT_SIZE.sm,
    letterSpacing: 0.4,
  },
  limitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: SPACING.sm,
    backgroundColor: 'rgba(255,255,255,0.1)',
    padding: 10,
    borderRadius: BORDER_RADIUS.surface,
  },
  limitText: {
    flexShrink: 1,
    color: '#fff',
    fontSize: 13,
    fontFamily: FONT_FAMILY.semiBold,
  },
  limitCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: BORDER_RADIUS.control,
    paddingHorizontal: SPACING.md,
    paddingVertical: 6,
    backgroundColor: '#fff',
  },
  limitCtaText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: FONT_SIZE.sm,
    color: AppColors.primary,
  },
  searchRow: {
    flexDirection: 'row',
    gap: SPACING.md,
    marginBottom: 4,
  },
  searchInputContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: AppColors.card,
    borderWidth: 1,
    borderColor: AppColors.border,
    borderRadius: BORDER_RADIUS.control,
    paddingHorizontal: SPACING.md,
    height: 50,
    gap: SPACING.sm,
  },
  searchInput: {
    ...SEARCH_TEXT,
    flex: 1,
    color: AppColors.text,
  },
  sortButton: {
    width: 50,
    height: 50,
    borderRadius: BORDER_RADIUS.control,
    backgroundColor: AppColors.card,
    borderWidth: 1,
    borderColor: AppColors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: SPACING.xl,
  },
  sortMenu: {
    backgroundColor: AppColors.card,
    borderWidth: 1,
    borderColor: AppColors.border,
    borderRadius: BORDER_RADIUS.overlay,
    padding: SPACING.sm,
    gap: 4,
    shadowColor: 'rgba(0,0,0,0.1)',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 3,
    maxWidth: 320,
    width: '100%',
    alignSelf: 'center',
  },
  sortMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.md,
    borderRadius: BORDER_RADIUS.control,
  },
  sortMenuText: {
    fontSize: FONT_SIZE.md,
    fontFamily: FONT_FAMILY.semiBold,
  },
  filters: {
    gap: SPACING.md,
    marginTop: SPACING.sm,
  },
  filtersLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    display: 'none',
  },
  filtersLabel: {
    color: AppColors.secondaryText,
    fontSize: FONT_SIZE.sm,
    fontFamily: FONT_FAMILY.bold,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  chipsScrollContent: {
    gap: SPACING.md,
    paddingRight: SPACING.lg,
  },
  chip: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: 10,
    borderRadius: BORDER_RADIUS.control,
    backgroundColor: AppColors.card,
    borderWidth: 1,
    borderColor: AppColors.border,
    shadowColor,
    shadowOpacity: 0.05,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: {
    fontSize: 13,
    fontFamily: FONT_FAMILY.semiBold,
    letterSpacing: -0.1,
  },
  errorBox: {
    borderRadius: BORDER_RADIUS.surface,
    padding: SPACING.lg,
    backgroundColor: 'rgba(255,107,107,0.10)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,107,107,0.25)',
    gap: 6,
  },
  errorTitle: {
    color: AppColors.text,
    fontFamily: FONT_FAMILY.bold,
    fontSize: FONT_SIZE.md,
  },
  errorText: {
    color: AppColors.secondaryText,
    fontSize: FONT_SIZE.sm,
    lineHeight: 16,
  },
  primary: {
    marginTop: 6,
    borderRadius: BORDER_RADIUS.control,
    paddingVertical: SPACING.lg,
    alignItems: 'center',
  },
  primaryText: {
    color: '#fff',
    fontFamily: FONT_FAMILY.bold,
    fontSize: FONT_SIZE.lg,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.lg,
    paddingVertical: SPACING.lg,
    paddingHorizontal: SPACING.lg,
    borderRadius: BORDER_RADIUS.surface,
    backgroundColor: AppColors.card,
    shadowColor,
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  logo: {
    width: 52,
    height: 52,
    borderRadius: BORDER_RADIUS.control,
    backgroundColor: '#F2F4F7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: {
    color: AppColors.text,
    fontFamily: FONT_FAMILY.bold,
    fontSize: FONT_SIZE.xl,
  },
  endedSection: {
    marginTop: SPACING.lg,
    gap: SPACING.sm,
  },
  endedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.xs,
  },
  endedTitle: {
    fontSize: FONT_SIZE.md,
    fontFamily: FONT_FAMILY.semiBold,
    letterSpacing: 0.3,
  },
  rowBody: {
    flex: 1,
    minWidth: 0,
    gap: 6,
  },
  rowLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  // Badges wrap to a second line rather than squeezing the category to "…".
  badgeRow: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  gridBadgeRow: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  /** Lets a long category truncate ("…") instead of wrapping or overflowing. */
  badgeShrink: {
    flexShrink: 1,
    minWidth: 0,
  },
  rowTitle: {
    flex: 1,
    color: AppColors.text,
    fontSize: 17,
    fontFamily: FONT_FAMILY.bold,
    letterSpacing: -0.3,
  },

  rowAmount: {
    color: AppColors.text,
    fontSize: FONT_SIZE.xxl,
    fontFamily: FONT_FAMILY.bold,
    letterSpacing: -0.5,
  },
  rowBillingDate: {
    flexShrink: 0,
    color: AppColors.secondaryText,
    fontSize: FONT_SIZE.md,
    fontFamily: FONT_FAMILY.medium,
  },
  // Grid view styles
  gridColumnWrapper: {
    gap: SPACING.md,
  },
  gridCard: {
    flex: 1,
    maxWidth: '50%',
    alignItems: 'center',
    padding: SPACING.lg,
    borderRadius: BORDER_RADIUS.surface,
    backgroundColor: AppColors.card,
    shadowColor: 'rgba(15,23,42,0.12)',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: 'transparent',
    gap: SPACING.sm,
  },
  gridCardTitle: {
    color: AppColors.text,
    fontSize: FONT_SIZE.md,
    fontFamily: FONT_FAMILY.bold,
    letterSpacing: -0.2,
    textAlign: 'center',
    marginTop: SPACING.sm,
  },
  gridCardPrice: {
    color: AppColors.text,
    fontSize: FONT_SIZE.xl,
    fontFamily: FONT_FAMILY.bold,
    letterSpacing: -0.4,
    marginTop: SPACING.xs,
  },
  gridCardDate: {
    textAlign: 'center',
    color: AppColors.secondaryText,
    fontSize: FONT_SIZE.sm,
    fontFamily: FONT_FAMILY.medium,
  },
});
