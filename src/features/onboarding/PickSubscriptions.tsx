import {
  Add01Icon,
  ArrowDown01Icon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  Search01Icon,
  Tick02Icon,
} from '@hugeicons/core-free-icons';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CurrencySelectorModal } from '@/src/components/CurrencySelectorModal';
import { ServiceLogo } from '@/src/components/ServiceLogo';
import { AppIcon } from '@/src/components/ui/AppIcon';
import { Button } from '@/src/components/ui/Button';
import { getCurrencySymbol } from '@/src/constants/currencies';
import { getServiceDomain, SERVICES, type Service } from '@/src/constants/services';
import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SEARCH_TEXT, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { serviceKey } from '@/src/features/duplicates/duplicates';
import { calendarDay } from '@/src/features/subscriptions/paymentDecisions';
import { t } from '@/src/i18n';
import { cycleLabel } from '@/src/i18n/labels';
import { formatMoney } from '@/src/utils/formatMoney';
import { formatShortDate } from '@/src/utils/formatShortDate';

import {
  deviceCurrency,
  draftMonthlyTotal,
  type DraftItem,
  loadDraft,
  MAX_DRAFT_ITEMS,
  type OnboardingDraft,
  saveDraft,
} from './draft';
import { DraftItemSheet, type DraftItemStart } from './DraftItemSheet';

/** The tiles shown before anything is searched: services most people pay for. */
export const POPULAR_SERVICE_IDS = [
  'netflix',
  'spotify',
  'youtube-premium',
  'amazon-prime',
  'disney-plus',
  'hbo-max',
  'chatgpt-plus',
  'google-one',
  'microsoft-365',
  'xbox-game-pass',
  'playstation-plus',
  'duolingo-plus',
] as const;

const POPULAR = POPULAR_SERVICE_IDS.map((id) => SERVICES.find((s) => s.id === id)).filter(
  (s): s is Service => !!s
);
const COLUMNS = 3;
const MAX_RESULTS = 6;

function rows<T>(list: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

type Props = {
  /** The draft is saved by then. */
  onContinue: () => void;
  onBack: () => void;
};

/**
 * Onboarding's second step: pick up to five subscriptions you pay for, each
 * with its price, how often and next payment, in one currency. Kept on the
 * device as you go (see draft.ts) and added to the account after sign-in.
 */
export function PickSubscriptions({ onContinue, onBack }: Props) {
  const { colors } = useTheme();
  const [draft, setDraft] = useState<OnboardingDraft | null>(null);
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<{ start: DraftItemStart; key?: string } | null>(null);
  const [pickingCurrency, setPickingCurrency] = useState(false);
  const loaded = useRef(false);

  // Pick up where they left off, or start in the phone's currency.
  useEffect(() => {
    let cancelled = false;
    void loadDraft().then((saved) => {
      if (cancelled) return;
      loaded.current = true;
      setDraft(saved ?? { currency: deviceCurrency(), items: [] });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const update = (next: OnboardingDraft) => {
    setDraft(next);
    void saveDraft(next);
  };

  const items = useMemo(() => draft?.items ?? [], [draft]);
  const currency = draft?.currency ?? 'USD';
  const picked = useMemo(() => new Map(items.map((i) => [i.key, i])), [items]);
  const full = items.length >= MAX_DRAFT_ITEMS;

  const trimmed = query.trim();
  const results = useMemo(() => {
    if (!trimmed) return [];
    const q = trimmed.toLowerCase();
    return SERVICES.filter((s) => s.name.toLowerCase().includes(q))
      .sort((a, b) => +!a.name.toLowerCase().startsWith(q) - +!b.name.toLowerCase().startsWith(q))
      .slice(0, MAX_RESULTS);
  }, [trimmed]);
  const customKey = serviceKey(trimmed);
  const exact = results.some((s) => serviceKey(s.name) === customKey);
  // A name of only punctuation ("???") has nothing to tell it apart by.
  const canAddCustom = customKey !== '' && !exact;

  /** Opens a service's sheet: its entry when it's in the list, else a new one. */
  const open = (name: string, category: string, suggested?: number) => {
    const key = serviceKey(name);
    const existing = picked.get(key);
    if (existing) {
      setEditing({ start: existing, key });
      return;
    }
    if (full) return;
    setEditing({
      start: {
        serviceName: name,
        category,
        suggestedAmount: currency === 'USD' ? suggested : undefined,
      },
    });
  };

  const save = (entry: Omit<DraftItem, 'key'>) => {
    if (!draft) return;
    const key = serviceKey(entry.serviceName);
    const item: DraftItem = { ...entry, key };
    const at = draft.items.findIndex((i) => i.key === key);
    const nextItems =
      at >= 0 ? draft.items.map((i, n) => (n === at ? item : i)) : [...draft.items, item];
    update({ ...draft, items: nextItems.slice(0, MAX_DRAFT_ITEMS) });
    setQuery('');
  };

  const remove = (key: string) => {
    if (!draft) return;
    update({ ...draft, items: draft.items.filter((i) => i.key !== key) });
  };

  // Set before the save settles, so a second tap can't open sign-in twice.
  const finishing = useRef(false);
  const [saving, setSaving] = useState(false);
  const finish = async () => {
    if (finishing.current) return;
    finishing.current = true;
    setSaving(true);
    // Sign-in reads the draft from the device, not from this screen: don't
    // go on unless it's really there. What's entered stays here to retry.
    const ok = !draft || (await saveDraft(draft));
    finishing.current = false;
    setSaving(false);
    if (!ok) {
      Alert.alert(t('onboarding.saveFailedTitle'), t('onboarding.saveFailedBody'));
      return;
    }
    onContinue();
  };

  const tile = (service: Service) => {
    const on = picked.has(serviceKey(service.name));
    const disabled = !on && full;
    return (
      <Pressable
        key={service.id}
        onPress={() => open(service.name, service.category, service.defaultPriceUSD)}
        disabled={disabled}
        style={[
          styles.tile,
          {
            backgroundColor: colors.card,
            borderColor: on ? colors.primary : colors.border,
          },
          disabled && styles.disabled,
        ]}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: on, disabled }}
        accessibilityLabel={service.name}
        testID={`onboardingTile_${service.id}`}
      >
        <ServiceLogo serviceName={service.name} domain={service.domain} size={44} />
        <Text style={[styles.tileName, { color: colors.text }]} numberOfLines={1}>
          {service.name}
        </Text>
        {on && (
          <View style={[styles.check, { backgroundColor: colors.primary }]}>
            <AppIcon icon={Tick02Icon} color="#FFFFFF" size={12} />
          </View>
        )}
      </Pressable>
    );
  };

  const resultRow = (service: Service) => {
    const on = picked.has(serviceKey(service.name));
    const disabled = !on && full;
    return (
      <Pressable
        key={service.id}
        onPress={() => open(service.name, service.category, service.defaultPriceUSD)}
        disabled={disabled}
        style={[styles.row, { borderBottomColor: colors.border }, disabled && styles.disabled]}
        accessibilityRole="button"
        accessibilityState={{ selected: on, disabled }}
        testID={`onboardingResult_${service.id}`}
      >
        <ServiceLogo serviceName={service.name} domain={service.domain} size={36} />
        <Text style={[styles.rowName, { color: colors.text }]} numberOfLines={1}>
          {service.name}
        </Text>
        <AppIcon
          icon={on ? Tick02Icon : Add01Icon}
          color={on ? colors.primary : colors.secondaryText}
          size={20}
        />
      </Pressable>
    );
  };

  const total = draftMonthlyTotal(items);

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={styles.topBar}>
        <Pressable
          onPress={onBack}
          style={[styles.back, { backgroundColor: colors.tertiaryBackground }]}
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
          testID="onboardingBack"
        >
          <AppIcon icon={ArrowLeft01Icon} color={colors.text} size={20} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.heading}>
          <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">
            {t('onboarding.pickTitle')}
          </Text>
          <Text style={[styles.subtitle, { color: colors.secondaryText }]}>
            {t('onboarding.pickBody', { max: MAX_DRAFT_ITEMS })}
          </Text>
        </View>

        <Pressable
          onPress={() => setPickingCurrency(true)}
          style={[styles.currency, { backgroundColor: colors.card, borderColor: colors.border }]}
          accessibilityRole="button"
          accessibilityLabel={t('onboarding.pricesIn', { currency })}
          testID="onboardingCurrency"
        >
          <Text style={[styles.currencyText, { color: colors.secondaryText }]}>
            {t('onboarding.pricesInLabel')}
          </Text>
          <Text style={[styles.currencyValue, { color: colors.text }]}>
            {getCurrencySymbol(currency) === currency
              ? currency
              : `${currency} (${getCurrencySymbol(currency)})`}
          </Text>
          <AppIcon icon={ArrowDown01Icon} color={colors.secondaryText} size={14} />
        </Pressable>

        <View style={[styles.search, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <AppIcon icon={Search01Icon} color={colors.secondaryText} size={18} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t('onboarding.searchPlaceholder')}
            placeholderTextColor={colors.secondaryText}
            style={[styles.searchInput, { color: colors.text }]}
            numberOfLines={1}
            autoCorrect={false}
            returnKeyType="search"
            accessibilityLabel={t('onboarding.searchPlaceholder')}
            testID="onboardingSearch"
          />
        </View>

        {trimmed ? (
          <View>
            {results.map(resultRow)}
            {canAddCustom && (
              <Pressable
                onPress={() => open(trimmed, 'Other')}
                disabled={full}
                style={[styles.row, { borderBottomColor: colors.border }, full && styles.disabled]}
                accessibilityRole="button"
                testID="onboardingAddCustom"
              >
                <View style={[styles.addIcon, { backgroundColor: colors.tertiaryBackground }]}>
                  <AppIcon icon={Add01Icon} color={colors.primary} size={18} />
                </View>
                <Text style={[styles.rowName, { color: colors.primary }]} numberOfLines={1}>
                  {t('onboarding.addCustom', { name: trimmed })}
                </Text>
              </Pressable>
            )}
          </View>
        ) : (
          <View style={styles.grid}>
            {rows(POPULAR, COLUMNS).map((row, i) => (
              <View key={i} style={styles.gridRow}>
                {row.map(tile)}
                {Array.from({ length: COLUMNS - row.length }, (_, n) => (
                  <View key={`gap${n}`} style={styles.tileSpace} />
                ))}
              </View>
            ))}
          </View>
        )}

        {items.length > 0 && (
          <View style={styles.list}>
            <Text style={[styles.listTitle, { color: colors.text }]}>
              {t('onboarding.yourList', { n: items.length, max: MAX_DRAFT_ITEMS })}
            </Text>
            <View style={[styles.listCard, { backgroundColor: colors.card }]}>
              {items.map((item, n) => (
                <Pressable
                  key={item.key}
                  onPress={() => setEditing({ start: item, key: item.key })}
                  style={[
                    styles.row,
                    styles.listRow,
                    { borderBottomColor: colors.border },
                    n === items.length - 1 && styles.lastRow,
                  ]}
                  accessibilityRole="button"
                  accessibilityHint={t('onboarding.editHint')}
                  testID={`onboardingItem_${item.key}`}
                >
                  <ServiceLogo
                    serviceName={item.serviceName}
                    domain={getServiceDomain(item.serviceName)}
                    size={36}
                  />
                  <View style={styles.itemText}>
                    <Text style={[styles.rowName, { color: colors.text }]} numberOfLines={1}>
                      {item.serviceName}
                    </Text>
                    {/* Price and date on lines of their own: one line ran out
                        of room on narrower phones and left the year alone. */}
                    <Text style={[styles.itemDetail, { color: colors.secondaryText }]}>
                      {t('onboarding.itemPrice', {
                        price: formatMoney(item.amount, currency),
                        cycle: cycleLabel(item.billingCycle),
                      })}
                    </Text>
                    <Text style={[styles.itemDetail, { color: colors.secondaryText }]}>
                      {t('onboarding.itemNext', {
                        date: formatShortDate(calendarDay(item.nextPayment)),
                      })}
                    </Text>
                  </View>
                  <AppIcon icon={ArrowRight01Icon} color={colors.secondaryText} size={16} />
                </Pressable>
              ))}
            </View>
            {full && (
              <Text style={[styles.note, { color: colors.secondaryText }]} testID="onboardingFull">
                {t('onboarding.full', { max: MAX_DRAFT_ITEMS })}
              </Text>
            )}
          </View>
        )}
      </ScrollView>

      <View style={[styles.footer, { borderTopColor: colors.border }]}>
        {items.length > 0 && (
          <Text style={[styles.total, { color: colors.text }]} testID="onboardingTotal">
            {t('onboarding.total', { amount: formatMoney(total, currency) })}
          </Text>
        )}
        <Button
          title={items.length ? t('onboarding.continue') : t('onboarding.skipForNow')}
          onPress={() => void finish()}
          variant={items.length ? 'primary' : 'secondary'}
          size="lg"
          disabled={!draft}
          loading={saving}
          testID="onboardingContinue"
        />
      </View>

      <DraftItemSheet
        visible={editing !== null}
        start={editing?.start ?? null}
        currency={currency}
        onSave={save}
        onRemove={editing?.key !== undefined ? () => remove(editing.key!) : undefined}
        onClose={() => setEditing(null)}
      />
      <CurrencySelectorModal
        visible={pickingCurrency}
        selectedCurrency={currency}
        onSelect={(code) => {
          if (draft) update({ ...draft, currency: code });
          setPickingCurrency(false);
        }}
        onClose={() => setPickingCurrency(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  topBar: { paddingHorizontal: SPACING.xl, paddingTop: SPACING.sm },
  back: {
    width: 40,
    height: 40,
    borderRadius: BORDER_RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { padding: SPACING.xl, gap: SPACING.xl, paddingBottom: SPACING.xxxl },
  heading: { gap: SPACING.sm },
  title: { fontSize: FONT_SIZE.display, fontFamily: FONT_FAMILY.bold, letterSpacing: -0.5 },
  subtitle: { fontSize: FONT_SIZE.lg, fontFamily: FONT_FAMILY.regular, lineHeight: 22 },
  currency: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.round,
    borderWidth: 1,
  },
  currencyText: { fontSize: FONT_SIZE.md, fontFamily: FONT_FAMILY.medium },
  currencyValue: { fontSize: FONT_SIZE.md, fontFamily: FONT_FAMILY.semiBold },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    height: 50,
    paddingHorizontal: SPACING.md,
    borderRadius: BORDER_RADIUS.control,
    borderWidth: 1,
  },
  searchInput: { ...SEARCH_TEXT, flex: 1 },
  grid: { gap: SPACING.md },
  gridRow: { flexDirection: 'row', gap: SPACING.md },
  tile: {
    flex: 1,
    alignItems: 'center',
    gap: SPACING.sm,
    paddingVertical: SPACING.lg,
    paddingHorizontal: SPACING.sm,
    borderRadius: BORDER_RADIUS.surface,
    borderWidth: 1.5,
  },
  tileSpace: { flex: 1 },
  tileName: { fontSize: FONT_SIZE.sm, fontFamily: FONT_FAMILY.semiBold, textAlign: 'center' },
  check: {
    position: 'absolute',
    top: SPACING.sm,
    right: SPACING.sm,
    width: 20,
    height: 20,
    borderRadius: BORDER_RADIUS.round,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.4 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingVertical: SPACING.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowName: { flexShrink: 1, fontSize: FONT_SIZE.lg, fontFamily: FONT_FAMILY.semiBold },
  addIcon: {
    width: 36,
    height: 36,
    borderRadius: BORDER_RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: { gap: SPACING.md },
  listTitle: { fontSize: FONT_SIZE.lg, fontFamily: FONT_FAMILY.bold },
  listCard: { borderRadius: BORDER_RADIUS.surface, paddingHorizontal: SPACING.lg },
  listRow: { paddingVertical: SPACING.md },
  lastRow: { borderBottomWidth: 0 },
  itemText: { flex: 1, gap: 2 },
  itemDetail: { fontSize: FONT_SIZE.sm, fontFamily: FONT_FAMILY.medium },
  note: { fontSize: FONT_SIZE.sm, fontFamily: FONT_FAMILY.medium },
  footer: {
    gap: SPACING.md,
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  total: { fontSize: FONT_SIZE.lg, fontFamily: FONT_FAMILY.bold, textAlign: 'center' },
});
