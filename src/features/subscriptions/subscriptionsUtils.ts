import {
  BillingCycle,
  CostSplit,
  PaymentMethod,
  PriceHistoryEntry,
  Subscription,
  SubscriptionCategory,
  SubscriptionListItem,
  TrialLength,
} from '@/src/features/subscriptions/types';
import { convertCurrency } from '@/src/lib/currencyConversion';
import { calendarDay, paymentDay } from './paymentDecisions';
import { displayEndDay, displayStartDay, displayTrialStart } from './billingCalendar';
import { t } from '@/src/i18n';
import { normalizeSplit, shareOf } from './split';

/**
 * Build a subscription payload for create/update operations.
 */
export function buildSubscriptionPayload(
  existing: Subscription | null,
  userId: string,
  base: {
    serviceName: string;
    category: SubscriptionCategory;
    amount: number;
    currency: string;
    billingCycle: Subscription['billingCycle'];
    billingDay: number;
    notes?: string;
    startDate?: number;
    endDate?: number;
    paymentMethod?: PaymentMethod;
    reminderDays?: number | null;
    reminderHour?: number | null;
    status?: Subscription['status'];
    snoozedUntil?: number | null;
    notificationId?: string | null;
    /** undefined preserves the existing value; null clears it. */
    trialStartedAt?: number | null;
    /** undefined preserves the existing value; null clears it. */
    trialEndsAt?: number | null;
    /** undefined preserves the existing history. */
    priceHistory?: PriceHistoryEntry[];
    /** undefined preserves the existing value; null clears it. */
    cancelledAt?: number | null;
    /** undefined preserves the existing value; null clears it. */
    endDateBeforeCancel?: number | null;
    /** undefined preserves the existing split; null removes it. */
    split?: CostSplit | null;
  }
) {
  // Trials don't apply to one-time payments. Otherwise resolve "undefined =
  // keep existing" so status-only writes (pause/resume) never drop a trial.
  const isOneTime = base.billingCycle === 'One-Time';
  const trialEndsAt = isOneTime
    ? null
    : base.trialEndsAt === undefined
      ? (existing?.trialEndsAt ?? null)
      : base.trialEndsAt;
  const trialStartedAt =
    trialEndsAt === null
      ? null
      : base.trialStartedAt === undefined
        ? (existing?.trialStartedAt ?? null)
        : base.trialStartedAt;

  // Clearing the end date in the editor removes the cancellation as well.
  const cancelledAt =
    base.endDate === undefined
      ? null
      : base.cancelledAt === undefined
        ? (existing?.cancelledAt ?? null)
        : base.cancelledAt;

  return {
    id: existing?.id,
    preserveSchedule:
      !!existing &&
      existing.startDate === (trialEndsAt ?? base.startDate) &&
      existing.endDate === base.endDate &&
      existing.billingCycle === base.billingCycle &&
      existing.billingDay === base.billingDay &&
      (existing.trialStartedAt ?? null) === trialStartedAt &&
      (existing.trialEndsAt ?? null) === trialEndsAt &&
      base.cancelledAt === undefined &&
      base.endDateBeforeCancel === undefined,
    userId: existing?.userId ?? userId,
    serviceName: base.serviceName,
    category: base.category,
    amount: base.amount,
    currency: base.currency,
    billingCycle: base.billingCycle,
    billingDay: base.billingDay,
    notes: base.notes,
    // Invariant: a trial's first charge is the billing anchor.
    startDate: trialEndsAt ?? base.startDate,
    endDate: base.endDate,
    paymentMethod: base.paymentMethod,
    reminderDays: base.reminderDays ?? null,
    reminderHour: base.reminderHour ?? 12,
    // Explicit null clears the snooze; undefined preserves the existing value.
    snoozedUntil:
      base.snoozedUntil === undefined ? (existing?.snoozedUntil ?? null) : base.snoozedUntil,
    notificationId: base.notificationId ?? null,
    trialStartedAt,
    trialEndsAt,
    priceHistory: base.priceHistory ?? existing?.priceHistory ?? [],
    split: base.split === undefined ? (existing?.split ?? null) : base.split,
    billingGaps: existing?.billingGaps ?? [],
    creationDay: existing?.creationDay,
    cancelledAt,
    endDateBeforeCancel:
      cancelledAt === null
        ? null
        : base.endDateBeforeCancel === undefined
          ? (existing?.endDateBeforeCancel ?? null)
          : base.endDateBeforeCancel,
    isArchived: false,
    status: base.status ?? (existing?.isArchived ? 'Archived' : 'Active'),
  };
}

/**
 * A fresher snooze worth preserving across a write, or null to proceed with
 * the normal recompute-and-clear path.
 */
export type PreservedSnooze = {
  snoozedUntil: number;
  notificationId: string | null;
} | null;

/**
 * "Preserve fresh snooze unless explicitly cleared" check, shared by the
 * editor save and pause/resume-merge write paths.
 *
 * Compares the snapshot the screen opened with against a freshly re-read
 * row: if a *newer* snooze landed mid-edit (e.g. a tray snooze action) and
 * the write keeps a reminder, the caller should persist the fresh snooze
 * fields instead of overwriting them with stale values.
 *
 * Returns the fresh snooze fields to preserve, or null when there is nothing
 * newer to preserve (caller proceeds with its normal path).
 */
export function resolvePreservedSnooze(args: {
  snapshot: Pick<Subscription, 'snoozedUntil'>;
  fresh: Pick<Subscription, 'snoozedUntil' | 'notificationId'> | null;
  keepsReminder: boolean;
}): PreservedSnooze {
  if (!args.keepsReminder) return null;
  const snapshotSnooze = args.snapshot.snoozedUntil ?? null;
  const freshSnooze = args.fresh?.snoozedUntil ?? null;
  if (freshSnooze === null) return null;
  if (snapshotSnooze !== null && freshSnooze <= snapshotSnooze) return null;
  return { snoozedUntil: freshSnooze, notificationId: args.fresh?.notificationId ?? null };
}

export function clampBillingDay(day: number): number {
  const safe = Math.round(day);
  return Math.max(1, Math.min(31, safe));
}

export function monthlyEquivalent(amount: number, cycle: BillingCycle): number {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  switch (cycle) {
    case 'Weekly':
      return safeAmount * 4.33;
    case 'Bi-weekly':
      return safeAmount * 2.16;
    case 'Monthly':
      return safeAmount;
    case 'Quarterly':
      return safeAmount / 3;
    case 'Semiannual':
      return safeAmount / 6;
    case 'Yearly':
      return safeAmount / 12;
    case 'One-Time':
      return 0;
    default:
      return safeAmount;
  }
}

const CYCLE_DAYS: Partial<Record<BillingCycle, number>> = { Weekly: 7, 'Bi-weekly': 14 };
const CYCLE_MONTHS: Partial<Record<BillingCycle, number>> = {
  Monthly: 1,
  Quarterly: 3,
  Semiannual: 6,
  Yearly: 12,
};

function midnight(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

/**
 * The nth charge date (n = 0 is the anchor itself), at local midnight.
 *
 * Computed from the anchor, never by stepping from the previous charge, so
 * month-based cycles clamp to the end of shorter months without drifting:
 * Jan 31 -> Feb 28 -> Mar 31 (stepping gave Jan 31 -> Mar 3 -> Apr 3 ...),
 * and a Feb 29 yearly charge falls on Feb 28 in common years. Day-based
 * cycles use calendar days, so DST changes can't shift them.
 */
export function nthBillingDate(anchor: Date, cycle: BillingCycle, n: number): Date {
  const a = midnight(anchor);
  if (cycle === 'One-Time' || n <= 0) return a;
  const days = CYCLE_DAYS[cycle];
  if (days) return new Date(a.getFullYear(), a.getMonth(), a.getDate() + days * n);
  const month = a.getMonth() + (CYCLE_MONTHS[cycle] ?? 1) * n;
  const lastDay = new Date(a.getFullYear(), month + 1, 0).getDate();
  return new Date(a.getFullYear(), month, Math.min(a.getDate(), lastDay));
}

/** How many charges fall on or before `day` (0 if the anchor is later). */
function chargesOnOrBefore(anchor: Date, cycle: BillingCycle, day: Date): number {
  const a = midnight(anchor);
  const end = midnight(day);
  if (a.getTime() > end.getTime()) return 0;
  if (cycle === 'One-Time') return 1;

  // Estimate from whole calendar days / months, then correct exactly.
  const days = CYCLE_DAYS[cycle];
  let n: number;
  if (days) {
    n = Math.floor(diffDays(a, end) / days);
  } else {
    const months = (end.getFullYear() - a.getFullYear()) * 12 + (end.getMonth() - a.getMonth());
    n = Math.floor(months / (CYCLE_MONTHS[cycle] ?? 1));
  }
  n = Math.max(0, n);
  while (n > 0 && nthBillingDate(a, cycle, n).getTime() > end.getTime()) n--;
  while (nthBillingDate(a, cycle, n + 1).getTime() <= end.getTime()) n++;
  return n + 1; // charges 0..n
}

/**
 * The date billing is anchored to: the start date, or for legacy rows
 * without one, createdAt moved to the stored billing day (Monthly/Yearly).
 * A billing day that doesn't exist in createdAt's month (e.g. 31 in Feb)
 * anchors to the previous month that has it, so later charges still land
 * on the 31st where possible (and month-end otherwise).
 */
export function billingAnchor(
  sub: Pick<
    Subscription,
    'startDate' | 'billingStartDay' | 'createdAt' | 'creationDay' | 'billingCycle' | 'billingDay'
  >
): Date {
  if (sub.startDate)
    return sub.billingStartDay
      ? calendarDay(sub.billingStartDay)
      : midnight(new Date(sub.startDate));
  const anchor = midnight(
    new Date(sub.creationDay ? `${sub.creationDay}T00:00:00` : sub.createdAt)
  );
  if ((sub.billingCycle === 'Monthly' || sub.billingCycle === 'Yearly') && sub.billingDay) {
    const day = clampBillingDay(sub.billingDay);
    let year = anchor.getFullYear();
    let month = anchor.getMonth();
    while (new Date(year, month + 1, 0).getDate() < day) {
      month -= 1;
      if (month < 0) {
        month = 11;
        year -= 1;
      }
    }
    return new Date(year, month, day);
  }
  return anchor;
}

/**
 * How many scheduled charges come before the first one that was actually
 * paid. Legacy rows (no start date) anchor to their billing day, which can
 * fall before createdAt (e.g. Jan 31 for a row created Feb 2): those
 * earlier charges belong to the schedule but were never paid, so history,
 * payment counts and totals start at createdAt. Rows with a start date
 * count from it.
 */
function unpaidLeadingCharges(
  sub: Pick<Subscription, 'startDate' | 'createdAt' | 'creationDay' | 'billingCycle'>,
  anchor: Date
): number {
  if (sub.startDate || sub.billingCycle === 'One-Time') return 0;
  const created = midnight(
    new Date(sub.creationDay ? `${sub.creationDay}T00:00:00` : sub.createdAt)
  );
  const dayBefore = new Date(created.getFullYear(), created.getMonth(), created.getDate() - 1);
  return chargesOnOrBefore(anchor, sub.billingCycle, dayBefore);
}

/** The first charge that counts as paid (see unpaidLeadingCharges). */
export function firstChargeDate(
  sub: Pick<Subscription, 'startDate' | 'createdAt' | 'billingCycle' | 'billingDay'>
): Date {
  const anchor = billingAnchor(sub);
  return nthBillingDate(anchor, sub.billingCycle, unpaidLeadingCharges(sub, anchor));
}

/** The first charge on or after `from`'s calendar day. */
export function nextBillingDate(from: Date, cycle: BillingCycle, anchor: Date): Date {
  // One-Time subscriptions don't recur
  if (cycle === 'One-Time') return midnight(anchor);
  const today = midnight(from);
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  return nthBillingDate(anchor, cycle, chargesOnOrBefore(anchor, cycle, yesterday));
}

export function diffDays(from: Date, to: Date): number {
  const a = new Date(from);
  const b = new Date(to);
  a.setHours(0, 0, 0, 0);
  b.setHours(0, 0, 0, 0);
  const ms = b.getTime() - a.getTime();
  return Math.round(ms / (1000 * 60 * 60 * 24));
}

export function toListItem(sub: Subscription, now: Date = new Date()): SubscriptionListItem {
  const anchor = billingAnchor(sub);
  // A cancellation treats a charge on that day as paid, even before midnight.
  const cancelledToday =
    typeof sub.cancelledAt === 'number' &&
    diffDays(now, new Date(sub.cancelledAt)) === 0 &&
    typeof sub.endDate === 'number';
  const settledToday = Boolean(sub.paymentLogs?.[paymentDay(now)]);
  const from =
    cancelledToday || settledToday
      ? new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
      : now;
  const next = nextBillingDate(from, sub.billingCycle, anchor);
  const status = sub.status ?? (sub.isArchived ? 'Archived' : 'Active');
  // Is another charge due? Not while paused or archived, not when the next
  // charge falls after the end date (cancelled or ended), and not for a
  // one-time payment already made.
  const end = displayEndDay(sub);
  const beyondEnd = end !== undefined && next > end;
  const hasUpcomingCharge =
    status === 'Active' &&
    !beyondEnd &&
    (sub.billingCycle !== 'One-Time' ||
      (!settledToday && next.getTime() >= midnight(now).getTime()));
  const share = shareOf(sub);

  return {
    id: sub.id,
    serviceName: sub.serviceName,
    category: sub.category,
    amount: sub.amount,
    currency: sub.currency,
    billingCycle: sub.billingCycle,
    billingDay: sub.billingDay,
    notes: sub.notes,
    myAmount: sub.amount * share,
    split: normalizeSplit(sub.split),
    // Your share, and none unless another charge is actually due.
    monthlyEquivalent: hasUpcomingCharge
      ? monthlyEquivalent(sub.amount * share, sub.billingCycle)
      : 0,
    nextBillingDateISO: next.toISOString(),
    nextBillingInDays: diffDays(now, next),
    status,
    isOnTrial: getTrialInfo(sub, now)?.active ?? false,
    hasUpcomingCharge,
    endDate: end?.getTime(),
    cancelledAt: sub.cancelledAt ?? null,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Free Trial Utilities
// ─────────────────────────────────────────────────────────────────────────────

export interface TrialInfo {
  /** True until the end of the day the trial ends (the first charge day). */
  active: boolean;
  endsAt: Date;
  startedAt: Date | null;
  /** Whole days until the first charge (0 on the day itself, never negative). */
  daysLeft: number;
  /** Trial length in days, when the start is known. */
  totalDays: number | null;
  /** 1-based day of the trial today, clamped to [1, totalDays]; null if unknown. */
  dayNumber: number | null;
}

/**
 * Derive trial state for a subscription, or null if it never had a trial.
 * One-time payments never have trials.
 */
export function getTrialInfo(
  sub: Pick<
    Subscription,
    | 'trialEndsAt'
    | 'trialStartedAt'
    | 'billingCycle'
    | 'trialStartDay'
    | 'billingStartDay'
    | 'startDate'
  >,
  now: Date = new Date()
): TrialInfo | null {
  if (typeof sub.trialEndsAt !== 'number' || sub.billingCycle === 'One-Time') return null;

  const endsAt =
    sub.billingStartDay && sub.startDate === sub.trialEndsAt
      ? calendarDay(sub.billingStartDay)
      : new Date(sub.trialEndsAt);
  endsAt.setHours(0, 0, 0, 0);
  const startedAt = displayTrialStart(sub) ?? null;

  const untilEnd = diffDays(now, endsAt);
  const totalDays = startedAt ? Math.max(1, diffDays(startedAt, endsAt)) : null;
  const dayNumber =
    startedAt && totalDays !== null
      ? Math.min(totalDays, Math.max(1, diffDays(startedAt, now) + 1))
      : null;

  return {
    active: untilEnd >= 0,
    endsAt,
    startedAt,
    daysLeft: Math.max(0, untilEnd),
    totalDays,
    dayNumber,
  };
}

/** Trials ending within this many days are highlighted as urgent. */
export const TRIAL_URGENT_DAYS = 3;

/** "Trial ends today" / "Trial ends tomorrow" / "Trial ends in N days". */
export function formatTrialCountdown(daysLeft: number): string {
  if (daysLeft <= 0) return t('subs.trialEndsToday');
  if (daysLeft === 1) return t('subs.trialEndsTomorrow');
  return t('subs.trialEndsInDays', { count: daysLeft });
}

/**
 * Compute the trial end (first charge) date from its start and a length.
 * Month lengths clamp to the target month's last day (Jan 31 + 1 month ->
 * Feb 28/29) rather than overflowing into the next month.
 */
export function computeTrialEnd(start: Date, length: TrialLength): Date {
  const end = new Date(start);
  end.setHours(0, 0, 0, 0);
  if ('days' in length) {
    end.setDate(end.getDate() + length.days);
    return end;
  }
  const day = end.getDate();
  end.setDate(1);
  end.setMonth(end.getMonth() + length.months);
  const lastDay = new Date(end.getFullYear(), end.getMonth() + 1, 0).getDate();
  end.setDate(Math.min(day, lastDay));
  return end;
}

// ─────────────────────────────────────────────────────────────────────────────
// Payment History Utilities
// ─────────────────────────────────────────────────────────────────────────────

export interface PaymentHistoryEntry {
  date: Date;
  /** The full bill on that day. */
  amount: number;
  /** Your share of it: `amount` unless the cost is split. */
  myAmount: number;
  currency: string;
  isPast: boolean;
}

type BillingSchedule = Pick<
  Subscription,
  'startDate' | 'createdAt' | 'billingCycle' | 'billingDay' | 'endDate' | 'billingGaps'
>;

/** Half-open ranges of charge indices that fell in a subscribed period. */
function* billableRanges(sub: BillingSchedule, anchor: Date, limit: number) {
  const countThrough = (day: Date) => chargesOnOrBefore(anchor, sub.billingCycle, day);
  const end = displayEndDay(sub);
  if (end) limit = Math.min(limit, countThrough(end));
  let start = unpaidLeadingCharges(sub, anchor);
  // Gaps are stored oldest first. Keep both boundary days billable.
  for (const gap of sub.billingGaps ?? []) {
    const stop = Math.min(limit, countThrough(new Date(gap.endedOn)));
    if (start < stop) yield [start, stop] as const;
    if (stop >= limit) return;
    const beforeResume = new Date(gap.resumedOn);
    beforeResume.setDate(beforeResume.getDate() - 1);
    start = Math.max(start, stop, countThrough(beforeResume));
  }
  if (start < limit) yield [start, limit] as const;
}

/** Used by the write path as well as the UI. A rendered row can go stale. */
export function isScheduledCharge(sub: BillingSchedule, date: Date): boolean {
  const anchor = billingAnchor(sub),
    limit = chargesOnOrBefore(anchor, sub.billingCycle, date);
  if (!limit || +nthBillingDate(anchor, sub.billingCycle, limit - 1) !== +midnight(date))
    return false;
  for (const [, stop] of billableRanges(sub, anchor, limit)) if (stop === limit) return true;
  return false;
}

/**
 * The price charged on `date`: the earliest previous price whose period
 * covers it, else the current price. With no history this is always the
 * current price (the behaviour before price history existed).
 *
 * Compared by calendar day: `until` is a local midnight from the device
 * that saved it, so it is normalised to midnight here (as priceTimeline and
 * the effective-date rules do). Otherwise, after a time-zone change, a
 * charge on the change day could get the old price while being marked as
 * the first charge at the new price.
 */
export function priceAt(
  sub: Pick<Subscription, 'amount' | 'currency' | 'priceHistory'>,
  date: Date
): { amount: number; currency: string } {
  const t = midnight(date).getTime();
  for (const entry of sub.priceHistory ?? []) {
    if (t < midnight(new Date(entry.until)).getTime()) {
      return { amount: entry.amount, currency: entry.currency };
    }
  }
  return { amount: sub.amount, currency: sub.currency };
}

/**
 * Generate payment history entries for a subscription.
 * Returns past payments (from the billing anchor to now, stopping at any end
 * date) and optionally future payments.
 *
 * @param sub - The subscription to generate history for
 * @param options - Configuration options
 * @param options.now - Reference date for "today" (defaults to current date)
 * @param options.futureCount - Number of future payments to include (default: 6)
 * @param options.maxPastCount - Maximum past payments to include (default: 100)
 */
export function generatePaymentHistory(
  sub: Subscription,
  options: {
    now?: Date;
    futureCount?: number;
    maxPastCount?: number;
  } = {}
): PaymentHistoryEntry[] {
  const { now = new Date(), futureCount = 6, maxPastCount = 100 } = options;
  const cycle = sub.billingCycle;
  const anchor = billingAnchor(sub);
  const today = midnight(now);
  const share = shareOf(sub);
  const entry = (date: Date, isPast: boolean): PaymentHistoryEntry => {
    const price = priceAt(sub, date);
    return { date, ...price, myAmount: price.amount * share, isPast };
  };

  // One-Time subscriptions have only one payment
  if (cycle === 'One-Time') {
    return isScheduledCharge(sub, anchor)
      ? [entry(anchor, anchor.getTime() <= today.getTime())]
      : [];
  }

  const entries: PaymentHistoryEntry[] = [];

  const firstFuture = chargesOnOrBefore(anchor, cycle, today);
  let toSkip = Math.max(0, countScheduledPayments(sub, now) - maxPastCount);
  let futureAdded = 0;
  for (const [start, stop] of billableRanges(sub, anchor, Infinity)) {
    const pastStop = Math.min(stop, firstFuture);
    const skip = Math.min(toSkip, Math.max(0, pastStop - start));
    toSkip -= skip;
    for (let n = start + skip; n < pastStop; n++) {
      entries.push(entry(nthBillingDate(anchor, cycle, n), true));
    }
    for (let n = Math.max(start, firstFuture); n < stop && futureAdded < futureCount; n++) {
      entries.push(entry(nthBillingDate(anchor, cycle, n), false));
      futureAdded++;
    }
  }

  return entries;
}

/**
 * Your share of every payment in a range: scheduled charges at the price of
 * the day (unless logged) plus logged paid amounts, on the day they were paid.
 */
export function* effectivePayments(
  sub: Subscription,
  from: Date | null,
  through: Date,
  includeEstimates = true
) {
  const end = midnight(through),
    anchor = billingAnchor(sub),
    logs = sub.paymentLogs,
    share = shareOf(sub);
  const start = from && midnight(from);
  const first = start
    ? chargesOnOrBefore(
        anchor,
        sub.billingCycle,
        new Date(start.getFullYear(), start.getMonth(), start.getDate() - 1)
      )
    : 0;
  if (includeEstimates)
    for (const [lo, hi] of billableRanges(
      sub,
      anchor,
      chargesOnOrBefore(anchor, sub.billingCycle, end)
    )) {
      for (let n = Math.max(first, lo); n < hi; n++) {
        const date = nthBillingDate(anchor, sub.billingCycle, n);
        if (!logs?.[paymentDay(date)]) {
          const price = priceAt(sub, date);
          yield { date, amount: price.amount * share, currency: price.currency };
        }
      }
    }
  // A different paid day can move money into this range from outside it.
  for (const log of Object.values(logs ?? {}))
    if (log.status === 'paid') {
      const date = calendarDay(log.paidOn);
      if ((!start || date >= start) && date <= end)
        yield { date, amount: log.amount * share, currency: log.currency };
    }
}
/**
 * Your share of everything spent on a subscription so far, at the price
 * actually charged each time, in the subscription's current currency (older
 * payments in another currency are converted).
 */
export function calculateTotalSpent(sub: Subscription, now: Date = new Date()): number {
  if (!sub.priceHistory?.length && !Object.keys(sub.paymentLogs ?? {}).length)
    return countScheduledPayments(sub, now) * sub.amount * shareOf(sub);
  let sum = 0;
  for (const p of effectivePayments(sub, null, now))
    sum += convertCurrency(p.amount, p.currency, sub.currency);
  return sum;
}

/**
 * Count the payments made so far: charges on or before today, stopping at
 * any end date. Consistent with generatePaymentHistory and getLastPaymentDate.
 */
export function countScheduledPayments(sub: BillingSchedule, now: Date = new Date()): number {
  const anchor = billingAnchor(sub);
  let count = 0;
  for (const [start, stop] of billableRanges(
    sub,
    anchor,
    chargesOnOrBefore(anchor, sub.billingCycle, now)
  )) {
    count += stop - start;
  }
  return count;
}

export function countPaymentsMade(
  sub: BillingSchedule & Pick<Subscription, 'paymentLogs'>,
  now: Date = new Date()
) {
  const today = paymentDay(now);
  let count = countScheduledPayments(sub, now);
  for (const [due, log] of Object.entries(sub.paymentLogs ?? {})) {
    if (due <= today && isScheduledCharge(sub, calendarDay(due))) count--;
    if (log.status === 'paid' && log.paidOn <= today) count++;
  }
  return count;
}

/** Refuse to restate recorded occurrences as different estimated dates. */
export function displacedPayment(sub: Subscription): string | undefined {
  return Object.keys(sub.paymentLogs ?? {}).find(
    (due) => !isScheduledCharge(sub, calendarDay(due))
  );
}

/**
 * Calculate how long the user has been subscribed.
 * Returns an object with years, months, and days.
 */
export function calculateSubscriptionDuration(
  sub: Subscription,
  now: Date = new Date()
): { years: number; months: number; days: number; formatted: string; short: string } {
  // The calendar start day the details screen shows, not the instant's local day.
  const anchor = displayStartDay(sub) ?? new Date(sub.createdAt);
  anchor.setHours(0, 0, 0, 0);

  const today = new Date(now);
  today.setHours(0, 0, 0, 0);

  // If start date is in the future
  if (anchor.getTime() > today.getTime()) {
    const formatted = t('subs.notStarted');
    return { years: 0, months: 0, days: 0, formatted, short: formatted };
  }

  let years = today.getFullYear() - anchor.getFullYear();
  let months = today.getMonth() - anchor.getMonth();
  let days = today.getDate() - anchor.getDate();

  if (days < 0) {
    months--;
    // Get days in previous month
    const prevMonth = new Date(today.getFullYear(), today.getMonth(), 0);
    days += prevMonth.getDate();
  }

  if (months < 0) {
    years--;
    months += 12;
  }

  // Format the duration string
  const parts: string[] = [];
  if (years > 0) parts.push(t('subs.years', { count: years }));
  if (months > 0) parts.push(t('subs.months', { count: months }));
  if (days > 0 || parts.length === 0) parts.push(t('subs.days', { count: days }));

  // At most two parts, and no days once it's a month or more: "11 months",
  // "1 year, 2 months", "12 days". Fits a stat tile.
  const short = years
    ? [t('subs.years', { count: years }), ...(months ? [t('subs.months', { count: months })] : [])]
    : months
      ? [t('subs.months', { count: months })]
      : [t('subs.days', { count: days })];

  return { years, months, days, formatted: parts.join(', '), short: short.join(', ') };
}

/**
 * Get the most recent payment date for a subscription.
 * Returns null if no payments have been made yet.
 */
export function getLastPaymentDate(sub: Subscription, now: Date = new Date()): Date | null {
  if (Object.keys(sub.paymentLogs ?? {}).length) {
    let last: Date | null = null;
    for (const p of effectivePayments(sub, null, now)) if (!last || p.date > last) last = p.date;
    return last;
  }
  const anchor = billingAnchor(sub);
  let last = -1;
  for (const [, stop] of billableRanges(
    sub,
    anchor,
    chargesOnOrBefore(anchor, sub.billingCycle, now)
  )) {
    last = stop - 1;
  }
  return last < 0 ? null : nthBillingDate(anchor, sub.billingCycle, last);
}

// ─────────────────────────────────────────────────────────────────────────────
// Calendar
// ─────────────────────────────────────────────────────────────────────────────

/**
 * - upcoming: a future charge that will happen.
 * - due: today's charge, not logged yet.
 * - estimated: a past charge with no log, assumed paid at the price then.
 * - paid / skipped: logged by the user.
 */
export type ChargeStatus = 'upcoming' | 'due' | 'estimated' | 'paid' | 'skipped';

export interface ScheduledCharge {
  /** Local midnight of the due day. */
  date: Date;
  /** The due day as YYYY-MM-DD. */
  day: string;
  /** Your share of the charge: of the logged amount for paid charges, else of the price on that day. */
  amount: number;
  /** The full bill behind `amount` (equal to it unless the cost is split). */
  fullAmount: number;
  currency: string;
  status: ChargeStatus;
  /** Set when a paid charge was logged with its paid day. */
  paidOn?: string;
  /** The first charge after a free trial. */
  trialEnd: boolean;
}

/**
 * Every charge due between two calendar days (inclusive), on its due date,
 * from the same schedule as Payment History and the home cards. Paused and
 * archived subscriptions have no future charges and, like Spending History,
 * no estimated past ones: only charges the user logged.
 */
export function chargesBetween(
  sub: Subscription,
  from: Date,
  to: Date,
  now: Date = new Date()
): ScheduledCharge[] {
  const cycle = sub.billingCycle;
  const anchor = billingAnchor(sub);
  const start = midnight(from);
  const today = midnight(now).getTime();
  const status = sub.status ?? (sub.isArchived ? 'Archived' : 'Active');
  const active = status === 'Active';
  // Cancelling today treats today's charge as already taken (see toListItem).
  const cancelledToday =
    typeof sub.cancelledAt === 'number' && diffDays(now, new Date(sub.cancelledAt)) === 0;
  const first = chargesOnOrBefore(
    anchor,
    cycle,
    new Date(start.getFullYear(), start.getMonth(), start.getDate() - 1)
  );
  const limit = chargesOnOrBefore(anchor, cycle, to);
  const trial = typeof sub.trialEndsAt === 'number' && cycle !== 'One-Time';
  const share = shareOf(sub);
  const priced = (bill: { amount: number; currency: string }) => ({
    amount: bill.amount * share,
    fullAmount: bill.amount,
    currency: bill.currency,
  });
  const out: ScheduledCharge[] = [];
  for (const [lo, hi] of billableRanges(sub, anchor, limit)) {
    for (let n = Math.max(lo, first); n < hi; n++) {
      const date = nthBillingDate(anchor, cycle, n);
      const day = paymentDay(date);
      const log = sub.paymentLogs?.[day];
      const base = { date, day, trialEnd: trial && n === 0, ...priced(priceAt(sub, date)) };
      if (log?.status === 'paid')
        out.push({
          ...base,
          status: 'paid',
          ...priced(log),
          paidOn: log.paidOn,
        });
      else if (log) out.push({ ...base, status: 'skipped' });
      else if (!active) continue;
      else if (date.getTime() > today) out.push({ ...base, status: 'upcoming' });
      else if (date.getTime() === today && !cancelledToday) out.push({ ...base, status: 'due' });
      else out.push({ ...base, status: 'estimated' });
    }
  }
  // Logs whose day left the schedule still record money (see Payment History).
  const last = paymentDay(to);
  for (const [day, log] of Object.entries(sub.paymentLogs ?? {})) {
    const date = calendarDay(day);
    if (day < paymentDay(start) || day > last || isScheduledCharge(sub, date)) continue;
    const base = { date, day, trialEnd: false, ...priced(priceAt(sub, date)) };
    out.push(
      log.status === 'paid'
        ? {
            ...base,
            status: 'paid',
            ...priced(log),
            paidOn: log.paidOn,
          }
        : { ...base, status: 'skipped' }
    );
  }
  return out.sort((a, b) => +a.date - +b.date);
}
