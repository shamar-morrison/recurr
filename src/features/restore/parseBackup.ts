import { CURRENCIES } from '@/src/constants/currencies';
import { formatDate } from '@/src/constants/dateFormats';
import {
  BILLING_CYCLES,
  PAYMENT_METHODS,
  type Subscription,
} from '@/src/features/subscriptions/types';
import { readCSV } from './csv';
import { readPaymentLogs, paymentDay } from '@/src/features/subscriptions/paymentDecisions';
import { displacedPayment } from '@/src/features/subscriptions/subscriptionsUtils';
import {
  MAX_SPLIT_PEOPLE,
  MAX_SPLIT_PERCENT,
  MIN_SPLIT_PEOPLE,
  MIN_SPLIT_PERCENT,
} from '@/src/features/subscriptions/split';
import { t } from '@/src/i18n';

export type DateOrder = 'DMY' | 'MDY';
export type ImportRow = { row: number; sourceId: string; sub: Subscription; legacy: boolean };
export type ParsedBackup = {
  rows: ImportRow[];
  errors: { row: number; message: string; sourceId?: string }[];
  legacy: boolean;
  needsDateOrder: boolean;
};
const currencies = new Set(CURRENCIES.map((c) => c.code));
/** A day/month order the file can't settle: the user picks DMY or MDY. */
class DateOrderNeeded extends Error {}

const fail = (message: string): never => {
  throw new Error(message);
};
const dayString = (n: number) => formatDate(new Date(n), 'YYYY-MM-DD');
function date(raw: string, order?: DateOrder): number {
  let y: number, m: number, d: number;
  const iso = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(raw);
  const local = /^(\d{1,2})([./-])(\d{1,2})\2(\d{4})$/.exec(raw);
  if (iso) [, y, m, d] = iso.map(Number);
  else if (local) {
    const a = +local[1],
      b = +local[3];
    y = +local[4];
    if (!order && a <= 12 && b <= 12 && a !== b)
      throw new DateOrderNeeded(t('restore.needDateOrder'));
    [d, m] = (order ?? (a > 12 ? 'DMY' : 'MDY')) === 'DMY' ? [a, b] : [b, a];
  } else {
    // Older system-format exports may contain a localized short month.
    // Accept only a date our own formatter can reproduce exactly.
    const parts = raw.match(/\d+/g) ?? [];
    const year = parts.find((part) => part.length === 4);
    // A numeric month may precede the day (e.g. 2024年2月29日). Try the
    // day numbers actually present rather than formatting every day of the year.
    const days = new Set(
      parts.filter((part) => part.length <= 2 && +part >= 1 && +part <= 31).map(Number)
    );
    if (year) {
      for (const day of days) {
        for (let month = 0; month < 12; month++) {
          const candidate = new Date(+year, month, day);
          if (candidate.getMonth() === month && formatDate(candidate, 'system') === raw)
            return +candidate;
        }
      }
    }
    return fail(t('restore.unrecognizedDate', { value: raw }));
  }
  const date = new Date(y, m - 1, d);
  if (y < 1000 || date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d)
    fail(t('restore.invalidDate', { value: raw }));
  return +date;
}
function amount(raw: string) {
  if (!/^(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?$/i.test(raw) || !Number.isFinite(+raw) || +raw <= 0)
    fail(t('restore.amountPositive'));
  return +raw;
}
function currency(raw: string) {
  const code = raw.toUpperCase();
  if (!currencies.has(code)) fail(t('restore.unsupportedCurrency', { value: raw }));
  return code;
}
function integer(raw: string, min: number, max: number, label: string) {
  if (!/^\d+$/.test(raw) || +raw < min || +raw > max)
    fail(t('restore.between', { label, min, max }));
  return +raw;
}
function instant(raw: string) {
  const ms = Date.parse(raw);
  if (!Number.isFinite(ms) || new Date(ms).toISOString() !== raw)
    fail(t('restore.badTimestamp', { value: raw }));
  return ms;
}
function list(raw: string): Record<string, unknown>[] {
  const parsed: unknown = JSON.parse(raw);
  if (
    !Array.isArray(parsed) ||
    !parsed.every((e) => e && typeof e === 'object' && !Array.isArray(e))
  )
    return fail(t('restore.invalidHistory'));
  return parsed;
}
function legacyInstant(raw: string, order?: DateOrder) {
  // Billing for legacy rows uses the calendar day, not the locale-formatted time.
  const day = raw.replace(/[\s,]+\d{1,2}:\d{2}.*$/u, '').trim();
  return date(day, order);
}

export function parseBackup(text: string, order?: DateOrder): ParsedBackup {
  const [header, ...records] = readCSV(text);
  if (!header || !records.length) throw new Error(t('restore.noRows'));
  const keys = header.map((h) => h.trim().toLowerCase());
  if (new Set(keys).size !== keys.length || keys.includes(''))
    throw new Error(t('restore.badColumns'));
  const versioned = keys.includes('backup version');
  const required = [
    'service name',
    'amount',
    'currency',
    'billing cycle',
    'billing day',
    ...(versioned
      ? [
          'id',
          'category',
          'status',
          'archived',
          'creation day',
          'created at',
          'updated at',
          'start date',
          'end date',
          'cancelled at',
          'end date before cancel',
          'trial started',
          'trial ends',
          'previous prices',
          'price history',
          'billing gaps',
          'payment method',
          'notes',
          'reminder days',
          'reminder hour (24h)',
        ]
      : []),
  ];
  for (const key of required)
    if (!keys.includes(key)) throw new Error(t('restore.missingColumn', { column: key }));
  if (
    !versioned &&
    ['billing gaps', 'previous prices', 'creation day', 'payment logs'].some((k) =>
      keys.includes(k)
    )
  )
    throw new Error(t('restore.missingVersion'));
  const legacy = !versioned && keys.includes('id');
  const result: ParsedBackup = { rows: [], errors: [], legacy, needsDateOrder: false };
  for (const [index, fields] of records.entries()) {
    const row = index + 2;
    try {
      if (fields.length !== keys.length) fail(t('restore.wrongColumns'));
      const raw = new Map(keys.map((key, i) => [key, fields[i]]));
      const get = (key: string) => raw.get(key)?.trim() ?? '';
      const day = (value: string) => {
        if (versioned && !/^\d{4}-\d{2}-\d{2}$/.test(value)) fail(t('restore.backupDates'));
        return date(value, order);
      };
      const optionalDay = (k: string) => (get(k) ? day(get(k)) : undefined);
      const v3 = get('backup version') === '3';
      if (versioned && !v3 && get('backup version') !== '2') fail(t('restore.unsupportedVersion'));
      if (v3 !== keys.includes('payment logs')) fail(t('restore.logsNeedV3'));
      const paymentLogs = v3 ? readPaymentLogs(JSON.parse(get('payment logs'))) : undefined;
      // The exporting device may be up to two calendar days ahead (UTC+14 vs UTC-12).
      const latest = new Date();
      latest.setDate(latest.getDate() + 2);
      if (
        paymentLogs &&
        Object.entries(paymentLogs).some(
          ([due, l]) =>
            due > paymentDay(latest) || (l.status === 'paid' && l.paidOn > paymentDay(latest))
        )
      )
        fail(t('restore.futureLog'));
      const serviceName = get('service name'),
        category = get('category') || 'Other';
      if (!serviceName || serviceName.length > 100 || category.length > 30)
        fail(t('restore.invalidName'));
      const sourceId = get('id');
      const localOriginId = versioned ? get('local origin id') || undefined : undefined;
      if (
        localOriginId &&
        (!/^local_[^/\x00-\x1f]+$/.test(localOriginId) || localOriginId.length > 300)
      )
        fail(t('restore.invalidOrigin'));
      if (
        (versioned && !sourceId) ||
        sourceId.length > 300 ||
        /[\/\x00-\x1f]/.test(sourceId) ||
        /^(?:\.{1,2}|__.*__)$/.test(sourceId)
      )
        fail(t('restore.invalidId'));
      const billingCycle =
        BILLING_CYCLES.find((c) => c.toLowerCase() === get('billing cycle').toLowerCase()) ??
        fail(t('restore.unknownCycle'));
      const startDate = optionalDay('start date'),
        endDate = optionalDay('end date');
      const trialStartedAt = optionalDay('trial started') ?? null,
        trialEndsAt = optionalDay('trial ends') ?? null;
      if (
        (trialStartedAt !== null && (trialEndsAt === null || trialStartedAt > trialEndsAt)) ||
        (trialEndsAt !== null && (trialEndsAt !== startDate || billingCycle === 'One-Time'))
      )
        fail(t('restore.trialMismatch'));
      const createdAt = get('created at')
        ? versioned
          ? instant(get('created at'))
          : legacyInstant(get('created at'), order)
        : (startDate ?? fail(t('restore.needStart')));
      const creationDay = versioned ? dayString(day(get('creation day'))) : dayString(createdAt);
      const updatedAt = get('updated at')
        ? versioned
          ? instant(get('updated at'))
          : legacyInstant(get('updated at'), order)
        : createdAt;
      const archived = get('archived').toLowerCase();
      if (archived && !['yes', 'no'].includes(archived)) fail(t('restore.archivedYesNo'));
      const status = (
        versioned || get('status') ? get('status') : archived === 'yes' ? 'Archived' : 'Active'
      ) as Subscription['status'];
      if (
        !['Active', 'Paused', 'Archived'].includes(status) ||
        ((versioned || archived) && archived !== (status === 'Archived' ? 'yes' : 'no'))
      )
        fail(t('restore.archivedStatus'));
      const cancelledAt = get('cancelled at')
        ? versioned
          ? instant(get('cancelled at'))
          : day(get('cancelled at'))
        : null;
      const endDateBeforeCancel = optionalDay('end date before cancel') ?? null;
      if (
        (cancelledAt !== null && (endDate === undefined || billingCycle === 'One-Time')) ||
        (endDateBeforeCancel !== null && cancelledAt === null)
      )
        fail(t('restore.cancelDates'));
      const price = (a: string, c: string, d: string) => ({
        amount: amount(a),
        currency: currency(c),
        until: day(d),
      });
      const history = get('price history');
      const priceHistory = versioned
        ? list(get('previous prices')).map((p) =>
            price(String(p.amount), String(p.currency), String(p.until))
          )
        : history
          ? history.split('; ').map((h) => {
              const match =
                /^(\S+) ([A-Z]{3}) until (.+)$/.exec(h) ?? fail(t('restore.priceHistory'));
              return price(match[1], match[2], match[3]);
            })
          : [];
      if (
        versioned &&
        priceHistory
          .map((p) => `${p.amount} ${p.currency} until ${dayString(p.until)}`)
          .join('; ') !== history
      )
        fail(t('restore.priceHistoryDisagree'));
      if (priceHistory.some((p, i) => i && p.until <= priceHistory[i - 1].until))
        fail(t('restore.priceHistoryOrder'));
      const billingGaps = versioned
        ? list(get('billing gaps')).map((g) => ({
            endedOn: day(String(g.endedOn)),
            resumedOn: day(String(g.resumedOn)),
          }))
        : [];
      if (
        billingGaps.some(
          (g, i) => g.resumedOn <= g.endedOn || (i && billingGaps[i - 1].resumedOn > g.endedOn)
        )
      )
        fail(t('restore.billingGaps'));
      const method = get('payment method');
      const paymentMethod = method
        ? (PAYMENT_METHODS.find((m) => m === method) ?? fail(t('restore.unknownMethod')))
        : undefined;
      if (!get('category') && versioned) fail(t('restore.categoryMissing'));
      // Shared cost: a head count, and a custom share (blank = an equal split).
      const people = get('split people'),
        percent = get('my share %');
      if (percent && !people) fail(t('restore.splitWithoutPeople'));
      const split = people
        ? {
            people: integer(people, MIN_SPLIT_PEOPLE, MAX_SPLIT_PEOPLE, 'Split people'),
            myPercent: percent
              ? integer(percent, MIN_SPLIT_PERCENT, MAX_SPLIT_PERCENT, 'My share %')
              : null,
          }
        : undefined;
      const sub: Subscription = {
        id: sourceId,
        localOriginId,
        userId: '',
        serviceName,
        category,
        status,
        isArchived: status === 'Archived',
        amount: amount(get('amount')),
        currency: currency(get('currency')),
        billingCycle,
        billingDay: integer(get('billing day'), 1, 31, 'Billing day'),
        startDate,
        billingStartDay: versioned && startDate !== undefined ? dayString(startDate) : undefined,
        billingEndDay: endDate == null ? undefined : dayString(endDate),
        trialStartDay: trialStartedAt == null ? undefined : dayString(trialStartedAt),
        endDayBeforeCancel:
          endDateBeforeCancel == null ? undefined : dayString(endDateBeforeCancel),
        endDate,
        createdAt,
        updatedAt,
        creationDay,
        trialStartedAt,
        trialEndsAt,
        cancelledAt,
        endDateBeforeCancel,
        priceHistory,
        paymentLogs,
        billingGaps,
        split,
        paymentMethod,
        notes: raw.get('notes') || undefined,
        reminderDays: get('reminder days')
          ? integer(get('reminder days'), 0, 31, 'Reminder days')
          : null,
        reminderHour: get('reminder hour (24h)')
          ? integer(get('reminder hour (24h)'), 0, 23, 'Reminder hour')
          : null,
      };
      if (displacedPayment(sub)) fail(t('restore.displacedPayment'));
      result.rows.push({ row, sourceId, legacy, sub });
    } catch (e) {
      const message = e instanceof Error ? e.message : t('restore.invalidRecord');
      if (e instanceof DateOrderNeeded) result.needsDateOrder = true;
      result.errors.push({ row, message, sourceId: fields[keys.indexOf('id')]?.trim() });
    }
  }
  return result;
}
