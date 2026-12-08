import { convertCurrency } from '@/src/lib/currencyConversion';
import { paymentDay } from './paymentDecisions';
import type { PaymentDecision } from './types';
import type { PaymentHistoryEntry } from './subscriptionsUtils';

/** Past charges by how they stand: To confirm is an estimate nobody logged yet. */
export type PaymentFilter = 'all' | 'toConfirm' | 'paid' | 'skipped';
export const PAYMENT_FILTERS: PaymentFilter[] = ['all', 'toConfirm', 'paid', 'skipped'];

type Logs = Record<string, PaymentDecision> | undefined;

export function paymentStatus(entry: PaymentHistoryEntry, logs: Logs) {
  const log = logs?.[paymentDay(entry.date)];
  if (log) return log.status;
  return entry.isPast ? 'estimated' : 'upcoming';
}

function matches(filter: PaymentFilter, status: ReturnType<typeof paymentStatus>) {
  if (filter === 'all') return true;
  if (filter === 'toConfirm') return status === 'estimated';
  return status === filter;
}

/** Your share of a past charge: what was logged, else the estimate; nothing when skipped. */
function chargeValue(entry: PaymentHistoryEntry, logs: Logs, share: number, currency: string) {
  const log = logs?.[paymentDay(entry.date)];
  if (log?.status === 'skipped') return 0;
  const amount = log?.status === 'paid' ? log.amount : entry.amount;
  const from = log?.status === 'paid' ? log.currency : entry.currency;
  return convertCurrency(amount * share, from, currency);
}

export interface PaymentYear {
  year: number;
  /** Newest first. */
  entries: PaymentHistoryEntry[];
  /** Charges taken (skipped ones not counted). */
  count: number;
  /** Your share, in the subscription's currency. */
  total: number;
}

/**
 * Past charges (newest first) narrowed to a filter and grouped by the year
 * they were due, with how many each filter would show.
 */
export function paymentYears(
  past: PaymentHistoryEntry[],
  logs: Logs,
  filter: PaymentFilter,
  share: number,
  currency: string
) {
  const counts: Record<PaymentFilter, number> = { all: 0, toConfirm: 0, paid: 0, skipped: 0 };
  const years: PaymentYear[] = [];
  for (const entry of past) {
    const status = paymentStatus(entry, logs);
    for (const f of PAYMENT_FILTERS) if (matches(f, status)) counts[f]++;
    if (!matches(filter, status)) continue;
    const year = entry.date.getFullYear();
    let group = years.at(-1);
    if (group?.year !== year) {
      group = { year, entries: [], count: 0, total: 0 };
      years.push(group);
    }
    group.entries.push(entry);
    if (status !== 'skipped') group.count++;
    group.total += chargeValue(entry, logs, share, currency);
  }
  return { years, counts };
}
