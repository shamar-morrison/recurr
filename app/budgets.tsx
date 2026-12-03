import { router, Stack, useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/src/components/ui/Button';
import { CategoryBadge } from '@/src/components/ui/CategoryBadge';
import { PremiumBadge } from '@/src/components/ui/PremiumBadge';
import { StackHeader } from '@/src/components/ui/StackHeader';
import { CURRENCIES } from '@/src/constants/currencies';
import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { useAuth } from '@/src/features/auth/AuthProvider';
import { budgetsFromForm, formFromBudgets } from '@/src/features/budgets/budgetForm';
import {
  Budgets,
  budgetStatus,
  categoryKeyResolver,
  dict,
  hasOwn,
  NO_BUDGETS,
} from '@/src/features/budgets/budgets';
import { useCategories } from '@/src/features/subscriptions/hooks';
import {
  useSubscriptionListItems,
  useSubscriptionsQuery,
} from '@/src/features/subscriptions/subscriptionsHooks';
import { formatMoney } from '@/src/utils/formatMoney';

/**
 * Monthly budgets: an overall budget (free) and per-category budgets
 * (premium). Budgets measure the monthly cost of active subscriptions.
 */
export default function BudgetsScreen() {
  const { colors } = useTheme();
  const { settings, setBudgets, isPremium } = useAuth();
  const currency = settings.currency;
  const saved = settings.budgets ?? NO_BUDGETS;
  const { allCategories, customCategories } = useCategories();
  // Category budgets are keyed by budget key (custom categories by id).
  const keyOf = useMemo(() => categoryKeyResolver(customCategories), [customCategories]);
  const validKeys = useMemo(() => new Set(allCategories.map(keyOf)), [allCategories, keyOf]);
  /** Keep only budgets for categories that still exist (drops deleted ones). */
  const prune = useCallback(
    (b: Budgets): Budgets => {
      const categories = dict<number>();
      for (const [key, amount] of Object.entries(b.categories)) {
        if (validKeys.has(key)) categories[key] = amount;
      }
      return { ...b, categories };
    },
    [validKeys]
  );
  const subscriptionsQuery = useSubscriptionsQuery();
  const items = useSubscriptionListItems(subscriptionsQuery.data);
  // Unknown until the list loads: don't show "$0.00" for spending we don't know.
  const costPending = subscriptionsQuery.data === undefined;
  const costText = (amount: number) =>
    costPending
      ? subscriptionsQuery.isError
        ? 'Current cost unavailable'
        : 'Loading current cost…'
      : `Currently ${formatMoney(amount, currency)}/mo`;

  const [form, setForm] = useState(() => formFromBudgets(saved));
  const [isSaving, setIsSaving] = useState(false);
  // Re-sync only when the saved VALUES change (e.g. a currency change
  // converts them), not whenever a settings snapshot recreates the object,
  // which would wipe an unsaved draft.
  const savedKey = JSON.stringify(saved);
  const savedRef = useRef(saved);
  savedRef.current = saved;
  // Paused from the moment Save is pressed: the optimistic update and a
  // rollback after a failure both change the saved values, and re-syncing
  // then would wipe the draft the user wants to retry. A draft is in the
  // currency it was typed in: if the currency changes (budgets converted),
  // the draft no longer means the same amounts, so it is replaced.
  const keepDraft = useRef(false);
  const draftCurrency = useRef(currency);
  useEffect(() => {
    if (keepDraft.current && draftCurrency.current === currency) return;
    keepDraft.current = false;
    draftCurrency.current = currency;
    setForm(formFromBudgets(savedRef.current));
  }, [savedKey, currency]);

  // Leave the screen after a save only if it's still the one in front: the
  // user may have gone back (or elsewhere) while the save was pending.
  const focused = useRef(false);
  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      return () => {
        focused.current = false;
      };
    }, [])
  );
  const leaveIfFocused = useCallback(() => {
    if (focused.current) router.back();
  }, []);

  const symbol = CURRENCIES.find((c) => c.code === currency)?.symbol ?? '$';
  const spentByCategory = useMemo(
    () => budgetStatus(items, NO_BUDGETS, currency, keyOf).spentByCategory,
    [items, currency, keyOf]
  );
  const totalSpent = useMemo(
    () => Object.values(spentByCategory).reduce((sum, n) => sum + n, 0),
    [spentByCategory]
  );

  const parsed = useMemo(() => {
    const result = budgetsFromForm(form.overall, form.categories, { includeCategories: isPremium });
    return 'budgets' in result ? { budgets: prune(result.budgets) } : result;
  }, [form, isPremium, prune]);
  const savedComparable = isPremium ? prune(saved) : { ...saved, categories: {} };
  const changed =
    'budgets' in parsed && JSON.stringify(parsed.budgets) !== JSON.stringify(savedComparable);
  const categoryTotal =
    'budgets' in parsed ? Object.values(parsed.budgets.categories).reduce((s, n) => s + n, 0) : 0;
  const overallLimit = 'budgets' in parsed ? parsed.budgets.overall : null;

  const handleSave = useCallback(async () => {
    if ('error' in parsed) {
      Alert.alert('Check your budgets', parsed.error);
      return;
    }
    keepDraft.current = true;
    draftCurrency.current = currency;
    setIsSaving(true);
    // Non-premium users keep any category budgets they had (just hidden).
    const save = setBudgets(
      isPremium ? parsed.budgets : { ...parsed.budgets, categories: prune(saved).categories }
    );
    // The outcome is attached to the save itself, so it is reported even if
    // it arrives after this screen has closed.
    const outcome = save.then(
      () => ({ ok: true as const }),
      (error: unknown) => ({ ok: false as const, error })
    );
    // Offline, Firestore keeps the write queued and the promise pending:
    // after a moment, treat it as saved (applied locally, syncs later)
    // instead of spinning.
    let cancelTimer = () => {};
    const timedOut = new Promise<'timeout'>((resolve) => {
      const timer = setTimeout(() => resolve('timeout'), 4000);
      cancelTimer = () => clearTimeout(timer);
    });
    const first = await Promise.race([outcome, timedOut]);
    cancelTimer(); // don't leave the timer running after the save settles

    if (first === 'timeout') {
      leaveIfFocused();
      void outcome.then((result) => {
        if (!result.ok) {
          Alert.alert(
            "Couldn't save budgets",
            "Your budget changes couldn't be saved, so your previous budgets were restored. Open Budgets to try again."
          );
        }
      });
      return;
    }

    setIsSaving(false);
    if (first.ok) {
      leaveIfFocused();
      return;
    }
    // Failed while still here: keep the draft (keepDraft stays on) so the
    // user can retry; the restored budgets make Save enabled again.
    const msg = first.error instanceof Error ? first.error.message : 'Unknown error';
    Alert.alert("Couldn't save budgets", `Your budgets weren't saved (${msg}). Please try again.`);
  }, [currency, isPremium, leaveIfFocused, parsed, prune, saved, setBudgets]);

  const customColor = (name: string) => customCategories.find((c) => c.name === name)?.color;

  return (
    <>
      <Stack.Screen
        options={{ headerShown: true, header: () => <StackHeader title="Budgets" showBack /> }}
      />
      <SafeAreaView
        style={[styles.container, { backgroundColor: colors.background }]}
        edges={['bottom']}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={[styles.intro, { color: colors.secondaryText }]}>
            Budgets track the monthly cost of your active subscriptions. A yearly plan counts as a
            twelfth of its price each month. Leave a field empty for no budget.
          </Text>

          {/* Overall */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.secondaryText }]}>OVERALL</Text>
            <View style={[styles.card, { backgroundColor: colors.card }]}>
              <View style={styles.row}>
                <View style={styles.rowText}>
                  <Text style={[styles.rowLabel, { color: colors.text }]}>Monthly budget</Text>
                  <Text style={[styles.rowHint, { color: colors.secondaryText }]}>
                    {costText(totalSpent)}
                  </Text>
                </View>
                <AmountInput
                  symbol={symbol}
                  value={form.overall}
                  onChange={(overall) => setForm((f) => ({ ...f, overall }))}
                  testID="budgetOverallInput"
                />
              </View>
            </View>
          </View>

          {/* By category */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: colors.secondaryText }]}>
                BY CATEGORY
              </Text>
              {!isPremium && <PremiumBadge size="sm" />}
            </View>

            {isPremium ? (
              <View style={[styles.card, { backgroundColor: colors.card }]}>
                {allCategories.map((name, i) => (
                  <View
                    key={name}
                    style={[
                      styles.row,
                      i > 0 && {
                        borderTopWidth: StyleSheet.hairlineWidth,
                        borderTopColor: colors.border,
                      },
                    ]}
                  >
                    <View style={styles.rowText}>
                      <CategoryBadge category={name} customColor={customColor(name)} size="sm" />
                      <Text style={[styles.rowHint, { color: colors.secondaryText }]}>
                        {costText(spentByCategory[keyOf(name)] ?? 0)}
                      </Text>
                    </View>
                    <AmountInput
                      symbol={symbol}
                      value={
                        hasOwn(form.categories, keyOf(name)) ? form.categories[keyOf(name)] : ''
                      }
                      onChange={(text) =>
                        setForm((f) => ({
                          ...f,
                          categories: { ...f.categories, [keyOf(name)]: text },
                        }))
                      }
                      testID={`budgetCategoryInput_${name}`}
                    />
                  </View>
                ))}
              </View>
            ) : (
              <Pressable
                onPress={() => router.push('/paywall')}
                style={[styles.card, styles.premiumCard, { backgroundColor: colors.card }]}
                testID="budgetCategoryUpsell"
              >
                <Text style={[styles.rowLabel, { color: colors.text }]}>
                  Set a budget for each category
                </Text>
                <Text style={[styles.rowHint, { color: colors.secondaryText }]}>
                  See which categories are over budget and get warned before adding to them.
                  Available with Premium.
                </Text>
              </Pressable>
            )}

            {isPremium && overallLimit !== null && categoryTotal > overallLimit && (
              <Text style={[styles.note, { color: colors.secondaryText }]} testID="budgetSumHint">
                Your category budgets add up to {formatMoney(categoryTotal, currency)}, more than
                your overall budget of {formatMoney(overallLimit, currency)}.
              </Text>
            )}
          </View>

          {'error' in parsed && (
            <Text style={[styles.error, { color: colors.negative }]}>{parsed.error}</Text>
          )}

          <Button
            title="Save budgets"
            onPress={handleSave}
            loading={isSaving}
            disabled={!changed || isSaving}
            testID="budgetSave"
          />
        </ScrollView>
      </SafeAreaView>
    </>
  );
}

function AmountInput({
  symbol,
  value,
  onChange,
  testID,
}: {
  symbol: string;
  value: string;
  onChange: (text: string) => void;
  testID?: string;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.amountInput,
        { backgroundColor: colors.background, borderColor: colors.border },
      ]}
    >
      <Text style={[styles.amountSymbol, { color: colors.secondaryText }]}>{symbol}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder="None"
        placeholderTextColor={colors.secondaryText}
        keyboardType={Platform.OS === 'web' ? 'default' : 'decimal-pad'}
        style={[styles.amountText, { color: colors.text }]}
        testID={testID}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: SPACING.xl,
    gap: SPACING.xl,
  },
  intro: {
    fontSize: FONT_SIZE.md,
    lineHeight: 20,
  },
  section: {
    gap: SPACING.sm,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  sectionTitle: {
    fontSize: FONT_SIZE.md,
    fontFamily: FONT_FAMILY.semiBold,
    marginLeft: SPACING.xs,
    letterSpacing: 0.5,
  },
  card: {
    borderRadius: BORDER_RADIUS.xl,
    overflow: 'hidden',
  },
  premiumCard: {
    padding: SPACING.lg,
    gap: SPACING.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
  },
  rowText: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  rowLabel: {
    fontSize: FONT_SIZE.lg,
    fontFamily: FONT_FAMILY.semiBold,
  },
  rowHint: {
    fontSize: FONT_SIZE.sm,
    fontFamily: FONT_FAMILY.medium,
  },
  amountInput: {
    flexDirection: 'row',
    alignItems: 'center',
    width: 120,
    borderRadius: BORDER_RADIUS.lg,
    borderWidth: 1,
    paddingHorizontal: SPACING.md,
    minHeight: 44,
    gap: 4,
  },
  amountSymbol: {
    fontSize: FONT_SIZE.md,
    fontFamily: FONT_FAMILY.semiBold,
  },
  amountText: {
    flex: 1,
    fontSize: FONT_SIZE.lg,
    fontFamily: FONT_FAMILY.semiBold,
    paddingVertical: SPACING.sm,
  },
  note: {
    fontSize: FONT_SIZE.sm,
    lineHeight: 18,
    marginLeft: SPACING.xs,
  },
  error: {
    fontSize: FONT_SIZE.sm,
    marginLeft: SPACING.xs,
  },
});
