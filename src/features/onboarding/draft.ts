import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Localization from 'expo-localization';

import { CURRENCIES } from '@/src/constants/currencies';
import { monthlyEquivalent } from '@/src/features/subscriptions/subscriptionsUtils';
import { BILLING_CYCLES, type BillingCycle } from '@/src/features/subscriptions/types';

/** The most subscriptions onboarding takes: the free plan's limit. */
export const MAX_DRAFT_ITEMS = 5;

/** A subscription entered during onboarding, before there is an account to save it to. */
export type DraftItem = {
  /** Stable id within the draft (the list's key). */
  key: string;
  serviceName: string;
  category: string;
  amount: number;
  billingCycle: BillingCycle;
  /** The next charge, local YYYY-MM-DD. Saved as the billing anchor. */
  nextPayment: string;
};

/** What onboarding collected: kept on the device until sign-in adds it to the account. */
export type OnboardingDraft = {
  /** Every item's currency, and a new account's default currency. */
  currency: string;
  items: DraftItem[];
};

export const DRAFT_KEY = 'onboardingDraft:v1';

const DAY = /^\d{4}-\d{2}-\d{2}$/;

function isItem(v: unknown): v is DraftItem {
  const i = v as DraftItem;
  return (
    !!i &&
    typeof i === 'object' &&
    typeof i.key === 'string' &&
    typeof i.serviceName === 'string' &&
    i.serviceName.trim().length > 0 &&
    typeof i.category === 'string' &&
    typeof i.amount === 'number' &&
    Number.isFinite(i.amount) &&
    i.amount >= 0 &&
    BILLING_CYCLES.includes(i.billingCycle) &&
    typeof i.nextPayment === 'string' &&
    DAY.test(i.nextPayment)
  );
}

/** A stored draft, or null when it's missing or unreadable. Bad items are dropped. */
export function parseDraft(raw: string | null): OnboardingDraft | null {
  if (!raw) return null;
  try {
    const d = JSON.parse(raw) as Partial<OnboardingDraft>;
    if (!d || typeof d.currency !== 'string' || !Array.isArray(d.items)) return null;
    if (!CURRENCIES.some((c) => c.code === d.currency)) return null;
    return { currency: d.currency, items: d.items.filter(isItem).slice(0, MAX_DRAFT_ITEMS) };
  } catch {
    return null;
  }
}

export async function loadDraft(): Promise<OnboardingDraft | null> {
  try {
    return parseDraft(await AsyncStorage.getItem(DRAFT_KEY));
  } catch {
    return null;
  }
}

/** Keeps the draft on the device. Never throws: false when it couldn't. */
export async function saveDraft(draft: OnboardingDraft): Promise<boolean> {
  try {
    await AsyncStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    return true;
  } catch (e) {
    console.warn('[onboarding] could not save the draft', e);
    return false;
  }
}

export async function clearDraft(): Promise<void> {
  try {
    await AsyncStorage.removeItem(DRAFT_KEY);
  } catch (e) {
    console.warn('[onboarding] could not clear the draft', e);
  }
}

/** What the draft costs a month, all in the draft's currency. */
export function draftMonthlyTotal(items: DraftItem[]): number {
  return items.reduce((sum, i) => sum + monthlyEquivalent(i.amount, i.billingCycle), 0);
}

/** The phone's region currency when the app supports it, else USD. */
export function deviceCurrency(): string {
  try {
    const code = Localization.getLocales()[0]?.currencyCode;
    if (code && CURRENCIES.some((c) => c.code === code)) return code;
  } catch {
    // Fall through to the default.
  }
  return 'USD';
}
