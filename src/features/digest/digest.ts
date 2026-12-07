import { paymentDay } from '@/src/features/subscriptions/paymentDecisions';
import { chargesBetween } from '@/src/features/subscriptions/subscriptionsUtils';
import type { Subscription } from '@/src/features/subscriptions/types';
import { convertCurrency } from '@/src/lib/currencyConversion';
import { formatMoney } from '@/src/utils/formatMoney';
import { priceWithShare } from '@/src/features/subscriptions/split';
import type { DigestSettings } from './digestSettings';
import { appLocale, t } from '@/src/i18n';

export type { DigestSettings } from './digestSettings';
export { DEFAULT_DIGEST } from './digestSettings';

/** How many weeks ahead are scheduled at a time. */
export const DIGESTS_AHEAD = 4;
/** Charges listed by name before "+N more". */
const LISTED = 4;

/**
 * The next `count` digest times after `now`, at the chosen local time. Each
 * is built from the calendar day, so a daylight-saving change can't move it.
 */
export function digestFireTimes(
  settings: Pick<DigestSettings, 'weekday' | 'hour' | 'minute'>,
  now: Date,
  count = DIGESTS_AHEAD
): Date[] {
  const at = (daysAhead: number) =>
    new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + daysAhead,
      settings.hour,
      settings.minute
    );
  let first = (settings.weekday - now.getDay() + 7) % 7;
  if (at(first) <= now) first += 7;
  return Array.from({ length: count }, (_, i) => at(first + i * 7));
}

/**
 * The seven days a digest covers: a morning digest (before noon) includes its
 * own day; a later one starts the next day.
 */
export function digestWindow(fireAt: Date): { from: Date; to: Date } {
  const start = fireAt.getDate() + (fireAt.getHours() < 12 ? 0 : 1);
  return {
    from: new Date(fireAt.getFullYear(), fireAt.getMonth(), start),
    to: new Date(fireAt.getFullYear(), fireAt.getMonth(), start + 6),
  };
}

export interface DigestContent {
  title: string;
  body: string;
  /** Charges in the week. */
  count: number;
  /** In the display currency. */
  total: number;
  /** The first charge's day (YYYY-MM-DD), for opening the Calendar there. */
  firstDay: string;
}

// No billing cycle repeats within a week, so each subscription has at most
// one charge in a digest.
type Item = {
  name: string;
  date: Date;
  /** Your share; `fullAmount` is the bill. */
  amount: number;
  fullAmount: number;
  currency: string;
  trialEnd: boolean;
};

/**
 * The digest for the week after `fireAt`, or null for a week without charges.
 * `hidden` leaves out names and amounts (App lock is on: the lock screen
 * shouldn't show them).
 */
export function buildDigest(
  subs: Subscription[],
  fireAt: Date,
  currency: string,
  options: { hidden: boolean; now?: Date }
): DigestContent | null {
  const now = options.now ?? new Date();
  const { from, to } = digestWindow(fireAt);
  const items: Item[] = [];
  let count = 0,
    total = 0,
    converted = false;
  for (const sub of subs)
    for (const c of chargesBetween(sub, from, to, now)) {
      if (c.status !== 'due' && c.status !== 'upcoming') continue;
      total += convertCurrency(c.amount, c.currency, currency);
      converted ||= c.currency.toUpperCase() !== currency.toUpperCase();
      count++;
      items.push({
        name: sub.serviceName.trim(),
        date: c.date,
        amount: c.amount,
        fullAmount: c.fullAmount,
        currency: c.currency,
        trialEnd: c.trialEnd,
      });
    }
  if (count === 0) return null;
  items.sort((a, b) => +a.date - +b.date || a.name.localeCompare(b.name));
  const charges = t('calendar.charges', { count });
  const firstDay = paymentDay(items[0].date);

  if (options.hidden)
    return {
      title: t('notifications.weekAhead'),
      body: t('notifications.weekAheadBody', { count }),
      count,
      total,
      firstDay,
    };

  const describe = (item: Item) => {
    const line = {
      name: item.name,
      day: item.date.toLocaleDateString(appLocale(), { weekday: 'short' }),
      price: priceWithShare(item.fullAmount, item.amount, item.currency),
    };
    return item.trialEnd
      ? t('notifications.digestTrialLine', line)
      : t('notifications.digestLine', line);
  };
  const listed = items.slice(0, LISTED).map(describe);
  if (items.length > LISTED) listed.push(t('notifications.more', { count: items.length - LISTED }));
  return {
    title: t('notifications.thisWeek', {
      charges,
      total: `${converted ? '≈ ' : ''}${formatMoney(total, currency)}`,
    }),
    body: listed.join(' · '),
    count,
    total,
    firstDay,
  };
}
