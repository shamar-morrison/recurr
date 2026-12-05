import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, Stack } from 'expo-router';
import {
  Add01Icon,
  AddCircleIcon,
  ArrowDown01Icon,
  ArrowUp01Icon,
  Calendar03Icon,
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
  ActivityIndicator,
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppColors } from '@/constants/colors';
import { ServiceLogo } from '@/src/components/ServiceLogo';
import { Button } from '@/src/components/ui/Button';
import { CategoryBadge } from '@/src/components/ui/CategoryBadge';
import { TrialBadge } from '@/src/components/ui/TrialBadge';
import { BudgetMeter } from '@/src/features/budgets/BudgetMeter';
import { budgetStatus, NO_BUDGETS } from '@/src/features/budgets/budgets';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { AppIcon } from '@/src/components/ui/AppIcon';
import { HORIZONTAL_SCROLL_PROPS } from '@/src/components/ui/horizontalScrollProps';
import { getServiceDomain } from '@/src/constants/services';
import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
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
import { convertCurrency } from '@/src/lib/currencyConversion';
import { remainingThisMonth } from '@/src/features/calendar/calendarData';
import { DuplicateGroupsNotice } from '@/src/features/duplicates/DuplicateGroupsNotice';
import { useDuplicateGroups } from '@/src/features/duplicates/useDuplicateGroups';
import { matchesSearch } from '@/src/features/duplicates/duplicates';
import { useDayKey } from '@/src/hooks/useDayKey';
import { formatMoney } from '@/src/utils/formatMoney';

const VIEW_MODE_STORAGE_KEY = '@recurr/subscriptions_view_mode';
const BUDGET_HINT_DISMISSED_KEY = '@recurr/budget_hint_dismissed';

type FilterChip = SubscriptionCategory | 'All';
type SortOption = 'Date' | 'CostAsc' | 'CostDesc' | 'Name';
type ViewMode = 'list' | 'grid';

export default function SubscriptionsHomeScreen() {
  const insets = useSafeAreaInsets();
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

  const atFreeLimit = useMemo(() => {
    if (isPremium || configLoading) return false;
    return items.length >= freeTierLimit;
  }, [isPremium, items.length, freeTierLimit, configLoading]);

  // Every charge still to come this month (weekly ones count each week), so
  // this matches the Calendar's remaining charges.
  const today = useDayKey();
  const { subscriptionsDueThisMonth, totalMonthlySpend } = useMemo(() => {
    const charges = remainingThisMonth(subscriptionsQuery.data ?? [], new Date(today));
    return {
      subscriptionsDueThisMonth: [...new Set(charges.map((c) => c.subscriptionId))],
      // Convert before summing so other currencies aren't added at face value.
      totalMonthlySpend: charges.reduce(
        (sum, c) => sum + convertCurrency(c.amount, c.currency, settings.currency),
        0
      ),
    };
  }, [subscriptionsQuery.data, today, settings.currency]);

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
      <View style={styles.headerActions}>
        <Pressable
          onPress={() => router.push('/(tabs)/(home)/calendar')}
          style={styles.headerButton}
          accessibilityLabel="Calendar"
          testID="subscriptionsHeaderCalendar"
        >
          <AppIcon icon={Calendar03Icon} color={colors.tint} size={20} />
        </Pressable>
        <Pressable
          onPress={handleAdd}
          style={styles.headerButton}
          accessibilityLabel="Add subscription"
          testID="subscriptionsHeaderAdd"
        >
          <AppIcon icon={Add01Icon} color={colors.tint} size={20} />
        </Pressable>
      </View>
    );
  }, [handleAdd, colors]);

  // Short on purpose: it shares a line with the badges. For trials the next
  // charge is the trial end (startDate = trialEndsAt); the TRIAL badge says so.
  const getBillingText = useCallback((isPaused: boolean, daysUntilBilling: number): string => {
    if (isPaused) return 'Paused';
    if (daysUntilBilling === 0) return 'Today';
    if (daysUntilBilling === 1) return 'Tomorrow';
    return `in ${daysUntilBilling} days`;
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
        return { text: 'Ended', color: colors.secondaryText, dim: true, showTrial: false };
      }
      if (end.kind === 'cancelled') {
        return {
          text: `Until ${formatShortDate(end.accessUntil.toISOString())}`,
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
              <Text style={[styles.rowAmount, { color: colors.text }]} numberOfLines={1}>
                {formatMoney(item.amount, item.currency)}
              </Text>
            </View>
            <View style={styles.rowLine}>
              <View style={styles.badgeRow}>
                <CategoryBadge category={item.category} size="sm" style={styles.badgeShrink} />
                {isOnTrial && <TrialBadge urgent={trialUrgent} />}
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
          </View>

          <Text style={[styles.gridCardPrice, { color: colors.text }]}>
            {formatMoney(item.amount, item.currency)}
          </Text>

          <Text style={[styles.gridCardDate, { color: billingColor }]} numberOfLines={1}>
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
            Ended ({endedItems.length})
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
        <View
          style={[styles.hero, { backgroundColor: colors.primary, shadowColor: colors.primary }]}
        >
          <View style={styles.heroTop}>
            {/* Top row: Label + Currency Badge */}
            <View style={styles.heroLabelRow}>
              <Text style={styles.heroLabel}>Total Monthly Spend</Text>
              <View style={styles.currencyBadge}>
                <Text style={styles.currencyBadgeText}>{settings.currency}</Text>
              </View>
            </View>

            {/* Amount display */}
            <View style={styles.heroAmountRow}>
              <Text style={styles.heroAmount}>
                {formatMoney(totalMonthlySpend, settings.currency)}
              </Text>
            </View>
          </View>

          {/* Active subscriptions pill */}
          <View style={styles.activeSubsPill}>
            <View style={styles.countCircle}>
              <Text style={[styles.countCircleText, { color: colors.primary }]}>
                {subscriptionsDueThisMonth.length}
              </Text>
            </View>
            <Text style={styles.activeSubsLabel}>Active subscriptions this month</Text>
          </View>

          {/* Monthly budget (or a one-time hint to set one) */}
          {overallBudget ? (
            <Pressable
              onPress={() => router.push('/budgets')}
              style={styles.heroBudget}
              testID="homeBudgetMeter"
            >
              <BudgetMeter
                line={overallBudget}
                currency={settings.currency}
                label="Monthly cost vs budget"
                onPrimary
              />
            </Pressable>
          ) : !budgetHintDismissed && items.length > 0 ? (
            <View style={styles.budgetHintRow}>
              <Pressable onPress={() => router.push('/budgets')} testID="homeBudgetHint">
                <Text style={styles.budgetHintText}>Set a monthly budget →</Text>
              </Pressable>
              <Pressable
                onPress={dismissBudgetHint}
                hitSlop={8}
                accessibilityLabel="Dismiss budget hint"
                testID="homeBudgetHintDismiss"
              >
                <Text style={styles.budgetHintDismiss}>✕</Text>
              </Pressable>
            </View>
          ) : null}

          {!isPremium ? (
            <View style={styles.limitRow}>
              <Text style={styles.limitText} testID="freeTierLimitText">
                {configLoading
                  ? 'Checking limit…'
                  : `Free tier: ${Math.min(items.length, freeTierLimit)}/${freeTierLimit} subscriptions`}
              </Text>
              {atFreeLimit ? (
                <Pressable
                  onPress={() => router.push('/paywall')}
                  style={[styles.limitCta, { borderColor: colors.tint }]}
                  testID="unlockPremiumCta"
                >
                  <Text style={[styles.limitCtaText, { color: colors.tint }]}>Unlock</Text>
                  <AppIcon icon={CrownIcon} color={colors.tint} size={16} />
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </View>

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
              placeholder="Search subscriptions..."
              placeholderTextColor={colors.secondaryText}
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
                  Next Bill Date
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
                  Highest Cost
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
                  Lowest Cost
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
                  Name (A-Z)
                </Text>
                {sortBy === 'Name' && <AppIcon icon={Tick02Icon} color={colors.tint} size={16} />}
              </Pressable>
            </Pressable>
          </Pressable>
        </Modal>

        <View style={styles.filters}>
          <View style={styles.filtersLeft}>
            <AppIcon icon={SlidersHorizontalIcon} color={colors.secondaryText} size={16} />
            <Text style={[styles.filtersLabel, { color: colors.secondaryText }]}>Filter</Text>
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
                    {chip}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {subscriptionsQuery.isLoading ? (
          <View style={styles.loadingBox} testID="subscriptionsLoading">
            <ActivityIndicator color={colors.tint} />
            <Text style={[styles.loadingText, { color: colors.secondaryText }]}>
              Loading subscriptions…
            </Text>
          </View>
        ) : null}

        {subscriptionsQuery.isError ? (
          <View style={styles.errorBox} testID="subscriptionsError">
            <Text style={[styles.errorTitle, { color: colors.text }]}>
              {`Couldn't`} load subscriptions
            </Text>
            <Text style={[styles.errorText, { color: colors.secondaryText }]}>
              Pull to refresh. If it keeps happening, try signing out and back in.
            </Text>
          </View>
        ) : null}

        {!subscriptionsQuery.isLoading && filteredItems.length === 0 ? (
          <EmptyState
            icon={
              filter === 'All' && !searchQuery ? (
                <AppIcon icon={AddCircleIcon} color={colors.tint} size={40} />
              ) : (
                <AppIcon icon={CancelCircleIcon} color={colors.tint} size={40} />
              )
            }
            title={filter === 'All' && !searchQuery ? 'Add your first subscription' : 'No matches'}
            description={
              filter === 'All' && !searchQuery
                ? `Start with your top 3. We'll estimate your monthly spend automatically.`
                : 'Try adjusting your search or filters.'
            }
            size="md"
            action={
              filter === 'All' && !searchQuery ? (
                <Button
                  size="sm"
                  title="Add Subscription"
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
    filteredItems.length,
    totalMonthlySpend,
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
  ]);

  return (
    <>
      <Stack.Screen options={{ title: 'Subscriptions', headerRight }} />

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

        <Pressable
          onPress={handleAdd}
          style={[
            styles.fab,
            { backgroundColor: colors.tint, bottom: Math.max(24, insets.bottom + 8) },
          ]}
          testID="subscriptionsFab"
        >
          <AppIcon icon={Add01Icon} color="#fff" size={22} />
        </Pressable>
      </View>
    </>
  );
}

function formatShortDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  } catch (e) {
    console.log('[subscriptions] formatShortDate failed', e);
    return '—';
  }
}

const shadowColor = 'rgba(15,23,42,0.12)';

const styles = StyleSheet.create({
  headerActions: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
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
    paddingBottom: 120,
  },
  top: {
    gap: SPACING.lg,
    paddingBottom: SPACING.sm,
  },
  hero: {
    borderRadius: BORDER_RADIUS.surface,
    padding: SPACING.xxl,
    backgroundColor: AppColors.primary,
    shadowColor: AppColors.primary,
    shadowOpacity: 0.3,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 4,
    gap: SPACING.lg,
  },
  heroTop: {
    gap: SPACING.md,
  },
  heroLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroLabel: {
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
  heroAmountRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: SPACING.sm,
  },
  heroAmount: {
    color: '#fff',
    fontSize: 42,
    fontFamily: FONT_FAMILY.bold,
    letterSpacing: -1.5,
  },
  heroBudget: {
    marginTop: SPACING.md,
  },
  budgetHintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: SPACING.md,
  },
  budgetHintText: {
    color: '#fff',
    fontSize: FONT_SIZE.sm,
    fontFamily: FONT_FAMILY.semiBold,
  },
  budgetHintDismiss: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: FONT_SIZE.md,
    paddingHorizontal: SPACING.xs,
  },
  activeSubsPill: {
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
  countCircleText: {
    color: AppColors.primary,
    fontSize: FONT_SIZE.md,
    fontFamily: FONT_FAMILY.bold,
  },
  activeSubsLabel: {
    color: '#fff',
    fontSize: 14,
    fontFamily: FONT_FAMILY.semiBold,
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
    flex: 1,
    fontSize: FONT_SIZE.md,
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
  loadingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingVertical: SPACING.md,
  },
  loadingText: {
    color: AppColors.secondaryText,
    fontSize: 13,
    fontFamily: FONT_FAMILY.semiBold,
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
  badgeRow: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    overflow: 'hidden',
  },
  gridBadgeRow: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    overflow: 'hidden',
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
  fab: {
    position: 'absolute',
    right: SPACING.xl,
    width: 60,
    height: 60,
    borderRadius: BORDER_RADIUS.round,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: AppColors.primary,
    shadowOpacity: 0.4,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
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
    color: AppColors.secondaryText,
    fontSize: FONT_SIZE.sm,
    fontFamily: FONT_FAMILY.medium,
  },
});
