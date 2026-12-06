import type {
  BillingCycle,
  PaymentMethod,
  Subscription,
  SubscriptionCategory,
  TrialLength,
} from '@/src/features/subscriptions/types';

import { t } from './index';

// Stored values stay English; these give their names in the app's language.

const CYCLE = {
  Weekly: 'weekly',
  'Bi-weekly': 'biweekly',
  Monthly: 'monthly',
  Quarterly: 'quarterly',
  Semiannual: 'semiannual',
  Yearly: 'yearly',
  'One-Time': 'oneTime',
} as const satisfies Record<BillingCycle, string>;

const CATEGORY = {
  Streaming: 'streaming',
  Music: 'music',
  Software: 'software',
  Utilities: 'utilities',
  Health: 'health',
  Food: 'food',
  Education: 'education',
  Shopping: 'shopping',
  AI: 'ai',
  Other: 'other',
} as const;

const METHOD = {
  'Credit Card': 'creditCard',
  'Debit Card': 'debitCard',
  PayPal: 'payPal',
  'Apple Pay': 'applePay',
  'Google Pay': 'googlePay',
  'Bank Transfer': 'bankTransfer',
  Cash: 'cash',
  Other: 'other',
} as const satisfies Record<PaymentMethod, string>;

const STATUS = {
  Active: 'active',
  Paused: 'paused',
  Archived: 'archived',
} as const satisfies Record<Subscription['status'], string>;

export const cycleLabel = (cycle: BillingCycle): string =>
  CYCLE[cycle] ? t(`labels.cycle.${CYCLE[cycle]}`) : cycle;

/** Built-in categories are translated; the user's own names are shown as typed. */
export const categoryLabel = (category: SubscriptionCategory): string =>
  Object.prototype.hasOwnProperty.call(CATEGORY, category)
    ? t(`labels.category.${CATEGORY[category as keyof typeof CATEGORY]}`)
    : category;

export const paymentMethodLabel = (method: PaymentMethod): string =>
  METHOD[method] ? t(`labels.paymentMethod.${METHOD[method]}`) : method;

export const statusLabel = (status: Subscription['status']): string =>
  STATUS[status] ? t(`labels.status.${STATUS[status]}`) : status;

/** "None" / "3 days before" / "2 weeks before" / "1 month before". */
export function reminderLabel(days: number | null | undefined): string {
  if (!days) return t('labels.reminder.none');
  if (days === 30) return t('labels.reminder.monthBefore');
  if (days % 7 === 0) return t('labels.reminder.weeksBefore', { count: days / 7 });
  return t('labels.reminder.daysBefore', { count: days });
}

/** "7 days" / "1 month". */
export const trialLengthLabel = (length: TrialLength): string =>
  'days' in length
    ? t('subs.days', { count: length.days })
    : t('subs.months', { count: length.months });
