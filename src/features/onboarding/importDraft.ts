import { serviceKey } from '@/src/features/duplicates/duplicates';
import { calendarDay } from '@/src/features/subscriptions/paymentDecisions';
import { buildSubscriptionPayload } from '@/src/features/subscriptions/subscriptionsUtils';
import type { Subscription, SubscriptionInput } from '@/src/features/subscriptions/types';

import type { DraftItem, OnboardingDraft } from './draft';

export type DraftImportPlan = {
  /** Added to the account. */
  add: DraftItem[];
  /** Skipped: the account already tracks a subscription with this name. */
  duplicates: DraftItem[];
  /** Skipped: past the free plan's limit. */
  overLimit: DraftItem[];
};

const counts = (s: Subscription) => s.status !== 'Archived' && !s.isArchived;

/**
 * Which onboarding subscriptions go into the account: names the account
 * already tracks are skipped (case, spacing and punctuation ignored), and
 * only as many as fit under `limit` (Infinity for Premium) are added.
 */
export function planDraftImport(
  items: DraftItem[],
  existing: Subscription[],
  limit: number
): DraftImportPlan {
  const tracked = new Set(existing.filter(counts).map((s) => serviceKey(s.serviceName)));
  let room = Math.max(0, limit - existing.filter(counts).length);
  const plan: DraftImportPlan = { add: [], duplicates: [], overLimit: [] };
  for (const item of items) {
    const key = serviceKey(item.serviceName);
    if (tracked.has(key)) {
      plan.duplicates.push(item);
    } else if (room > 0) {
      plan.add.push(item);
      tracked.add(key);
      room--;
    } else {
      plan.overLimit.push(item);
    }
  }
  return plan;
}

/**
 * The subscription to save for an onboarding entry: active, billed from its
 * next payment on (so no past payments are made up), with the account's
 * usual reminder.
 */
export function draftItemInput(
  item: DraftItem,
  currency: string,
  userId: string,
  reminderDays: number | null
): SubscriptionInput {
  const next = calendarDay(item.nextPayment);
  return buildSubscriptionPayload(null, userId, {
    serviceName: item.serviceName.trim(),
    category: item.category,
    amount: item.amount,
    currency,
    billingCycle: item.billingCycle,
    billingDay: next.getDate(),
    startDate: next.getTime(),
    reminderDays,
    reminderHour: 12,
    status: 'Active',
    split: null,
  });
}

export type DraftImportResult = {
  added: Subscription[];
  /** Still in the draft, to try again next time. */
  failed: DraftItem[];
};

/**
 * Saves each planned entry. The draft keeps only what didn't save, for the
 * next attempt (an entry that did save is skipped then as a duplicate even
 * if the app closed before this finished); once nothing is left, it's
 * cleared.
 */
export async function importDraftItems(
  draft: OnboardingDraft,
  plan: DraftImportPlan,
  deps: {
    userId: string;
    reminderDays: number | null;
    save: (input: SubscriptionInput) => Promise<Subscription>;
    persist: (draft: OnboardingDraft) => Promise<void>;
    clear: () => Promise<void>;
    /** False once the account changed (signed out): stop writing. */
    stillCurrent: () => boolean;
  }
): Promise<DraftImportResult> {
  const added: Subscription[] = [];
  const failed: DraftItem[] = [];
  for (const [i, item] of plan.add.entries()) {
    if (!deps.stillCurrent()) {
      // Signed out part way: keep the rest for whoever signs in next.
      failed.push(...plan.add.slice(i));
      break;
    }
    try {
      added.push(
        await deps.save(draftItemInput(item, draft.currency, deps.userId, deps.reminderDays))
      );
    } catch (e) {
      console.warn('[onboarding] could not add', item.serviceName, e);
      failed.push(item);
    }
  }
  if (failed.length) await deps.persist({ ...draft, items: failed });
  else await deps.clear();
  return { added, failed };
}
