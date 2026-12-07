/** Default built-in categories */
export type DefaultCategory =
  | 'Streaming'
  | 'Music'
  | 'Software'
  | 'Utilities'
  | 'Health'
  | 'Food'
  | 'Education'
  | 'Shopping'
  | 'AI'
  | 'Other';

/** Category can be a default or custom string */
export type SubscriptionCategory = DefaultCategory | (string & {});

export type BillingCycle =
  | 'Weekly'
  | 'Bi-weekly'
  | 'Monthly'
  | 'Quarterly'
  | 'Semiannual'
  | 'Yearly'
  | 'One-Time';

export type CurrencyCode = string;

export type PaymentDecision =
  | { status: 'skipped'; recordedAt: number }
  | { status: 'paid'; amount: number; currency: string; paidOn: string; recordedAt: number };
/** Sparse overlay keyed by scheduled local YYYY-MM-DD, never by the actual paid day. */
export type PaymentLogs = Record<string, PaymentDecision>;

/**
 * A PREVIOUS price: charges before `until` (epoch ms, local midnight) cost
 * `amount` in `currency`. The subscription's own amount/currency is the
 * current price (always the price of the next charge). Oldest first.
 */
export type PriceHistoryEntry = {
  amount: number;
  currency: CurrencyCode;
  until: number;
};

/**
 * A cost shared with other people. `amount` stays the full bill; totals
 * count only your share (see shareOf).
 */
export type CostSplit = {
  /** People sharing, you included (2–20). */
  people: number;
  /** Your custom share, a whole percent (1–99); null = an equal split. */
  myPercent?: number | null;
};

export type PaymentMethod =
  | 'Credit Card'
  | 'Debit Card'
  | 'PayPal'
  | 'Apple Pay'
  | 'Google Pay'
  | 'Bank Transfer'
  | 'Cash'
  | 'Other';

export type Subscription = {
  id: string;
  userId: string;
  serviceName: string;
  category: SubscriptionCategory;
  amount: number;
  currency: CurrencyCode;
  billingCycle: BillingCycle;
  billingDay: number;
  startDate?: number;
  /** Calendar anchor pinned on the first payment log; moving time zones must not move the occurrence. */
  billingStartDay?: string;
  billingEndDay?: string;
  trialStartDay?: string;
  endDayBeforeCancel?: string;
  endDate?: number;
  paymentMethod?: PaymentMethod;
  notes?: string;
  status: 'Active' | 'Paused' | 'Archived';
  /** @deprecated use status === 'Archived' */
  isArchived?: boolean;
  reminderDays?: number | null; // Days before billing to remind (null = no reminder)
  reminderHour?: number | null; // Hour of day for reminder (0-23, null = default noon)
  notificationId?: string | null; // Scheduled notification identifier
  snoozedUntil?: number | null; // Epoch ms the reminder is snoozed until (null = not snoozed)
  /** Epoch ms (local midnight) the free trial began. Informational only. */
  trialStartedAt?: number | null;
  /**
   * Epoch ms (local midnight) the free trial ends = the first paid charge.
   * Invariant: when set, `startDate === trialEndsAt`, so all billing math
   * (next charge, history, totals) already treats the trial as unpaid time.
   * Trial state is derived from this (see getTrialInfo), never stored.
   */
  trialEndsAt?: number | null;
  /** Previous prices, oldest first (see PriceHistoryEntry). Empty = never changed. */
  priceHistory?: PriceHistoryEntry[];
  paymentLogs?: PaymentLogs;
  /** Shared with other people; null or absent = not shared. */
  split?: CostSplit | null;
  /**
   * Epoch ms the user marked it cancelled ("I cancelled"). Cancelling sets
   * endDate to the last day of the paid period; this tells a cancellation
   * apart from a fixed-term end date the user set themselves.
   */
  cancelledAt?: number | null;
  /** The end date in place before cancelling (restored on undo); null = none. */
  endDateBeforeCancel?: number | null;
  /** Unpaid calendar days strictly between the last day of access and resubscription. */
  billingGaps?: { endedOn: number; resumedOn: number }[];
  /** Local-only: true when the last Firestore write failed and a retry is still due. Never synced. */
  pendingSync?: boolean;
  /** Local-only retry intent: metadata-only saves must not replay an old schedule. */
  pendingScheduleChange?: boolean;
  createdAt: number;
  /** Original local creation date for legacy billing anchors restored in another zone. */
  creationDay?: string;
  /** Previous local ID retained when an offline-created subscription is promoted. */
  localOriginId?: string;
  updatedAt: number;
};

export const REMINDER_OPTIONS = [
  { label: 'None', value: null },
  { label: '1 day before', value: 1 },
  { label: '2 days before', value: 2 },
  { label: '3 days before', value: 3 },
  { label: '1 week before', value: 7 },
  { label: '2 weeks before', value: 14 },
  { label: '1 month before', value: 30 },
] as const;

export type ReminderDays = (typeof REMINDER_OPTIONS)[number]['value'];

// Generate 24-hour time options (0-23)
export const REMINDER_TIME_OPTIONS: readonly { value: number }[] = Array.from(
  { length: 24 },
  (_, hour) => ({
    value: hour,
  })
);

export type ReminderHour = number | null;

/** Preset free-trial lengths offered in the editor. */
export type TrialLength = { days: number } | { months: number };

export const TRIAL_LENGTH_OPTIONS: readonly { label: string; value: TrialLength }[] = [
  { label: '7 days', value: { days: 7 } },
  { label: '14 days', value: { days: 14 } },
  { label: '1 month', value: { months: 1 } },
  { label: '3 months', value: { months: 3 } },
];

/** Reminder applied when a trial is saved with reminders off. */
export const DEFAULT_TRIAL_REMINDER_DAYS = 2;

export type SubscriptionInput = Omit<Subscription, 'id' | 'createdAt' | 'updatedAt'> & {
  id?: string;
  preserveSchedule?: boolean;
};

export type SubscriptionListItem = {
  id: string;
  serviceName: string;
  category: SubscriptionCategory;
  amount: number;
  currency: CurrencyCode;
  billingCycle: BillingCycle;
  billingDay: number;
  notes?: string;
  /** Your share of each charge: `amount` unless the cost is split. */
  myAmount: number;
  /** Set when the cost is shared (see shareOf). */
  split: CostSplit | null;
  /** Your share, per month (0 when no further charge is due). */
  monthlyEquivalent: number;
  nextBillingDateISO: string;
  nextBillingInDays: number;
  status: Subscription['status'];
  /** True while a free trial has not yet converted (see getTrialInfo). */
  isOnTrial: boolean;
  /**
   * Whether another charge is due: false when paused, when the next charge
   * falls after the end date (cancelled or ended), or for a one-time
   * payment already made. Forward-looking views use this.
   */
  hasUpcomingCharge: boolean;
  endDate?: number;
  cancelledAt?: number | null;
};

export const DEFAULT_CATEGORIES: DefaultCategory[] = [
  'Streaming',
  'Music',
  'Software',
  'Utilities',
  'Health',
  'Food',
  'Education',
  'Shopping',
  'AI',
  'Other',
];

/** @deprecated Use DEFAULT_CATEGORIES instead */
export const SUBSCRIPTION_CATEGORIES = DEFAULT_CATEGORIES;

/** Check if a category is a built-in default */
export function isDefaultCategory(category: string): category is DefaultCategory {
  return DEFAULT_CATEGORIES.includes(category as DefaultCategory);
}

export const BILLING_CYCLES: BillingCycle[] = [
  'Weekly',
  'Bi-weekly',
  'Monthly',
  'Quarterly',
  'Semiannual',
  'Yearly',
  'One-Time',
];

export const PAYMENT_METHODS: PaymentMethod[] = [
  'Credit Card',
  'Debit Card',
  'PayPal',
  'Apple Pay',
  'Google Pay',
  'Bank Transfer',
  'Cash',
  'Other',
];
