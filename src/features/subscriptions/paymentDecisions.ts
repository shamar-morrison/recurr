import { CURRENCIES } from '@/src/constants/currencies';
import { formatDate } from '@/src/constants/dateFormats';
import type { PaymentDecision, PaymentLogs } from './types';
import { t } from '@/src/i18n';

export const paymentDay = (d: Date) => formatDate(d, 'YYYY-MM-DD');
export function calendarDay(key: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) throw new Error(t('paymentErrors.dateFormat'));
  const d = new Date(`${key}T00:00:00`);
  if (!Number.isFinite(+d) || paymentDay(d) !== key)
    throw new Error(t('paymentErrors.invalidDate'));
  return d;
}
export function readDecision(value: unknown): PaymentDecision {
  if (!value || typeof value !== 'object') throw new Error(t('paymentErrors.invalidRecord'));
  const v = value as Partial<Record<keyof Extract<PaymentDecision, { status: 'paid' }>, unknown>>;
  const { recordedAt } = v;
  if (typeof recordedAt !== 'number' || !Number.isSafeInteger(recordedAt) || recordedAt < 0)
    throw new Error(t('paymentErrors.invalidTimestamp'));
  if (v.status === 'skipped') return { status: 'skipped', recordedAt };
  if (
    v.status !== 'paid' ||
    typeof v.amount !== 'number' ||
    !Number.isFinite(v.amount) ||
    v.amount < 0
  )
    throw new Error(t('paymentErrors.amountZeroOrMore'));
  if (typeof v.currency !== 'string' || !CURRENCIES.some((c) => c.code === v.currency))
    throw new Error(t('paymentErrors.currency'));
  if (typeof v.paidOn !== 'string') throw new Error(t('paymentErrors.paidDate'));
  calendarDay(v.paidOn);
  return { status: 'paid', recordedAt, paidOn: v.paidOn, currency: v.currency, amount: v.amount };
}
export function readPaymentLogs(value: unknown): PaymentLogs {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error(t('paymentErrors.invalidHistory'));
  const entries = Object.entries(value).map(([key, v]) => {
    calendarDay(key);
    return [key, readDecision(v)] as const;
  });
  return Object.fromEntries(entries);
}
export type PaymentEdit = {
  due: string;
  expected: PaymentDecision | null;
  next: PaymentDecision | null;
};
export function applyPaymentEdit(
  logs: PaymentLogs = {},
  edit: PaymentEdit,
  today = new Date()
): PaymentLogs {
  calendarDay(edit.due);
  const next = edit.next && readDecision(edit.next);
  if (edit.due > paymentDay(today) || (next?.status === 'paid' && next.paidOn > paymentDay(today)))
    throw new Error(t('paymentErrors.future'));
  const current = logs[edit.due] ?? null;
  const equal = (a: PaymentDecision | null, b: PaymentDecision | null) =>
    JSON.stringify(a && readDecision(a)) === JSON.stringify(b && readDecision(b));
  if (equal(current, next)) return logs;
  if (!equal(current, edit.expected)) throw new Error(t('paymentErrors.changed'));
  const result = { ...logs };
  if (next) result[edit.due] = next;
  else delete result[edit.due];
  return result;
}

/** Three-way merge of logs edited on two copies since `base`. An undo (a
 * missing key) counts as an edit; if both copies changed a charge, the newer
 * record wins, and a record beats an undo. */
export function mergePaymentLogs(
  base: PaymentLogs,
  mine: PaymentLogs,
  theirs: PaymentLogs
): PaymentLogs {
  const same = (a?: PaymentDecision, b?: PaymentDecision) =>
    JSON.stringify(a ? readDecision(a) : null) === JSON.stringify(b ? readDecision(b) : null);
  const merged: PaymentLogs = {};
  for (const due of new Set([...Object.keys(base), ...Object.keys(mine), ...Object.keys(theirs)])) {
    const [b, m, t] = [base[due], mine[due], theirs[due]];
    const pick = same(m, b)
      ? t
      : same(t, b)
        ? m
        : (m?.recordedAt ?? -1) >= (t?.recordedAt ?? -1)
          ? m
          : t;
    if (pick) merged[due] = pick;
  }
  return merged;
}
