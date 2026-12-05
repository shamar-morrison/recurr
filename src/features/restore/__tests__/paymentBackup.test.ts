import { makeSubscription, localDate } from '@/src/test-utils/makeSubscription';
import { generateCSV } from '@/src/features/export/exportService';
import { calculateTotalSpent } from '@/src/features/subscriptions/subscriptionsUtils';
import { parseBackup } from '../parseBackup';
import { previewBackup } from '../preview';
import { restoreSelection } from '../restore';
import type { Subscription } from '@/src/features/subscriptions/types';
jest.mock('expo-file-system', () => ({}));
jest.mock('expo-sharing', () => ({}));
it('restores a logged amount and skipped month once and rejects conflicting history', async () => {
  const sub = makeSubscription({
    amount: 12,
    startDate: localDate(2024, 3, 31),
    paymentLogs: {
      '2024-03-31': {
        status: 'paid',
        amount: 9,
        currency: 'USD',
        paidOn: '2024-04-02',
        recordedAt: 5,
      },
      '2024-04-30': { status: 'skipped', recordedAt: 6 },
    },
  });
  const text = generateCSV([sub], 'system', true),
    parsed = parseBackup(text);
  expect(parsed.errors).toEqual([]);
  expect(text).toContain('Payment Logs');
  let saved: Subscription[] = [];
  const store = {
    account: () => 'u',
    limit: () => 10,
    read: async () => ({ subscriptions: saved, categories: [], revision: 0 }),
    insert: jest.fn(async (_u: string, rows: ReturnType<typeof previewBackup>) => {
      saved = rows.map((r) => r.sub);
    }),
    reminder: jest.fn(),
  };
  const restore = () =>
    restoreSelection(store, 'u', parsed, previewBackup(parsed, saved, []), new Map());
  expect((await restore()).added).toBe(1);
  expect((await restore()).added).toBe(0);
  expect(saved[0].paymentLogs).toEqual(sub.paymentLogs);
  expect(calculateTotalSpent(saved[0], new Date(2024, 4, 1))).toBe(9);
  expect(previewBackup(parsed, [{ ...sub, paymentLogs: {} }], [])[0].verdict).toBe('conflict');
  expect(parseBackup(text.replace('2024-04-02', 'invalid')).errors).toHaveLength(1);
});
it('restores a same-day trial when the stored instant appears a day later than its pin', () => {
  const instant = localDate(2024, 4, 1);
  const sub = makeSubscription({
    startDate: instant,
    trialEndsAt: instant,
    trialStartedAt: instant,
    billingStartDay: '2024-03-31',
  });
  const parsed = parseBackup(generateCSV([sub], 'system', true));
  expect(parsed.errors).toEqual([]);
  expect(parsed.rows[0].sub.trialStartedAt).toBe(localDate(2024, 3, 31));
  expect(previewBackup(parsed, [sub], [])[0].verdict).toBe('identical');
});
it('round-trips a trial exported across zones with different DST rules', () => {
  // Both were midnight in La Paz (UTC-4). In the suite's New York zone
  // only the March 1 instant falls on the previous calendar day.
  const start = Date.parse('2024-03-01T00:00:00-04:00'),
    end = Date.parse('2024-03-31T00:00:00-04:00');
  const sub = makeSubscription({
    startDate: end,
    trialEndsAt: end,
    trialStartedAt: start,
    billingStartDay: '2024-03-31',
  });
  const parsed = parseBackup(generateCSV([sub], 'system', true));
  expect(parsed.errors).toEqual([]);
  expect(parsed.rows[0].sub.trialStartedAt).toBe(localDate(2024, 3, 1));
  expect(previewBackup(parsed, [sub], [])[0].verdict).toBe('identical');
});
it('accepts logs dated up to two days ahead of the restoring zone but not later', () => {
  jest.useFakeTimers().setSystemTime(localDate(2024, 12, 4, 10));
  try {
    const logs = (due: string) =>
      makeSubscription({
        startDate: localDate(2024, 11, 6),
        paymentLogs: {
          [due]: { status: 'paid', amount: 5, currency: 'USD', paidOn: due, recordedAt: 1 },
        },
      });
    // Logged at UTC+14 on its Dec 6 while it is still Dec 4 at UTC-12.
    expect(parseBackup(generateCSV([logs('2024-12-06')], 'system', true)).errors).toEqual([]);
    expect(parseBackup(generateCSV([logs('2024-12-07')], 'system', true)).errors).toEqual([
      expect.objectContaining({ message: 'Payment log contains a future date.' }),
    ]);
  } finally {
    jest.useRealTimers();
  }
});
