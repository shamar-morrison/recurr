import type { BillingCycle } from '@/src/features/subscriptions/types';
import { t } from '@/src/i18n';

/**
 * Human-readable labels for each billing cycle.
 * Provides natural phrasing (e.g., "Weekly" instead of "Every 1 week").
 */
const BILLING_CYCLE_LABELS = {
  'One-Time': 'oneTime',
  Weekly: 'weekly',
  'Bi-weekly': 'biweekly',
  Monthly: 'monthly',
  Quarterly: 'quarterly',
  Semiannual: 'semiannual',
  Yearly: 'yearly',
} as const satisfies Record<BillingCycle, string>;

/**
 * Returns a human-readable label for the given billing cycle.
 *
 * @param cycle - The billing cycle enum value
 * @returns Human-readable billing cycle label
 */
export function getBillingCycleLabel(cycle: BillingCycle): string {
  const key = BILLING_CYCLE_LABELS[cycle];
  return key ? t(`labels.cyclePhrase.${key}`) : cycle;
}
