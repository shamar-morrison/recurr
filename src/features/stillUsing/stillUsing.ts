import AsyncStorage from '@react-native-async-storage/async-storage';

import { canCancel } from '@/src/features/subscriptions/cancellation';
import {
  chargesBetween,
  type ScheduledCharge,
} from '@/src/features/subscriptions/subscriptionsUtils';
import type { BillingCycle, Subscription } from '@/src/features/subscriptions/types';

/** What the user said the last time they were asked about a subscription. */
export type StillUsingAnswer = { answer: 'keep' | 'later' | 'no'; at: number };
export type StillUsingAnswers = Record<string, StillUsingAnswer>;

/** Only ask when the next charge is this close, so "no" can still save it. */
export const ASK_WITHIN_DAYS = 7;
/** "Yes, keep it" holds for this long on monthly and weekly plans. */
export const KEEP_DAYS = 90;
export const LATER_DAYS = 3;
/** "Not anymore" gives this long to cancel before asking again. */
export const NO_DAYS = 7;
/** Just added: assume it's wanted for now (a trial ending is still asked). */
export const NEW_GRACE_DAYS = 30;

const LONG_CYCLES: BillingCycle[] = ['Quarterly', 'Semiannual', 'Yearly'];
const DAY = 24 * 60 * 60 * 1000;

export type StillUsingReason = 'trial' | 'renewal' | 'checkin';

export type StillUsingCheck = {
  sub: Subscription;
  reason: StillUsingReason;
  /** The charge the answer can still save. */
  charge: ScheduledCharge;
};

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/**
 * The subscriptions to ask "Still using?" about now: active, recurring and
 * not cancelled, with a charge within ASK_WITHIN_DAYS, when a trial is ending,
 * a long-cycle plan renews, or a shorter plan hasn't been confirmed in
 * KEEP_DAYS. Trials first, then the soonest charge.
 */
export function dueCheckIns(
  subs: Subscription[],
  answers: StillUsingAnswers,
  now: Date = new Date()
): StillUsingCheck[] {
  const today = startOfDay(now);
  const until = new Date(today.getFullYear(), today.getMonth(), today.getDate() + ASK_WITHIN_DAYS);
  const checks: StillUsingCheck[] = [];

  for (const sub of subs) {
    const status = sub.status ?? (sub.isArchived ? 'Archived' : 'Active');
    if (status !== 'Active' || !canCancel(sub, now)) continue;
    const charge = chargesBetween(sub, today, until, now).find(
      (c) => c.status === 'upcoming' || c.status === 'due'
    );
    if (!charge) continue;

    // Answered while it was still a local, offline-created row.
    const said = answers[sub.id] ?? (sub.localOriginId ? answers[sub.localOriginId] : undefined);
    const since = (days: number) => said !== undefined && now.getTime() - said.at < days * DAY;
    if (said?.answer === 'later' && since(LATER_DAYS)) continue;
    if (said?.answer === 'no' && since(NO_DAYS)) continue;
    const kept = said?.answer === 'keep' ? said.at : null;

    let reason: StillUsingReason;
    if (charge.trialEnd) {
      // A "keep" from before this trial began doesn't answer for it.
      const trialStart = sub.trialStartedAt ?? sub.createdAt;
      if (kept !== null && kept >= trialStart) continue;
      reason = 'trial';
    } else if (LONG_CYCLES.includes(sub.billingCycle)) {
      if (now.getTime() - sub.createdAt < NEW_GRACE_DAYS * DAY) continue;
      // Kept within this renewal's window: answered for this renewal.
      const windowOpens = charge.date.getTime() - (ASK_WITHIN_DAYS + 1) * DAY;
      if (kept !== null && kept >= windowOpens) continue;
      reason = 'renewal';
    } else {
      const confirmed = kept ?? sub.createdAt;
      if (now.getTime() - confirmed < KEEP_DAYS * DAY) continue;
      reason = 'checkin';
    }
    checks.push({ sub, reason, charge });
  }

  return checks.sort(
    (a, b) =>
      Number(b.reason === 'trial') - Number(a.reason === 'trial') ||
      +a.charge.date - +b.charge.date ||
      a.sub.serviceName.localeCompare(b.sub.serviceName)
  );
}

// Device-local, per account: answers aren't synced (see the PR for why).
const keyFor = (uid: string) => `stillUsing:answers:v1:${uid}`;

function readAnswers(raw: unknown): StillUsingAnswers {
  const out: StillUsingAnswers = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    const v = value as Partial<StillUsingAnswer> | null;
    if (
      v &&
      (v.answer === 'keep' || v.answer === 'later' || v.answer === 'no') &&
      typeof v.at === 'number'
    )
      out[id] = { answer: v.answer, at: v.at };
  }
  return out;
}

export async function loadAnswers(uid: string): Promise<StillUsingAnswers> {
  try {
    return readAnswers(JSON.parse((await AsyncStorage.getItem(keyFor(uid))) ?? '{}'));
  } catch {
    return {};
  }
}

export async function saveAnswers(uid: string, answers: StillUsingAnswers): Promise<void> {
  await AsyncStorage.setItem(keyFor(uid), JSON.stringify(answers));
}

/** Answers for subscriptions that no longer exist are dropped, so the store doesn't grow forever. */
export function pruneAnswers(answers: StillUsingAnswers, subs: Subscription[]): StillUsingAnswers {
  const live = new Set(subs.flatMap((s) => (s.localOriginId ? [s.id, s.localOriginId] : [s.id])));
  return Object.fromEntries(Object.entries(answers).filter(([id]) => live.has(id)));
}

/** Device-local switch for the check-ins (on unless turned off). */
export const STILL_USING_ENABLED_KEY = 'stillUsing:enabled:v1';
