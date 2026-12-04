import { generateCSV } from '@/src/features/export/exportService';
import {
  calculateTotalSpent,
  countPaymentsMade,
  toListItem,
} from '@/src/features/subscriptions/subscriptionsUtils';
import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';
import { parseBackup } from '../parseBackup';
import { readCSV } from '../csv';

jest.mock('expo-file-system', () => ({}));
jest.mock('expo-sharing', () => ({}));
const header = 'Service Name,Amount,Currency,Billing Cycle,Billing Day,Start Date';
it('preserves payment and upcoming-charge behavior, notes and midnight reminders', () => {
  const base = makeSubscription({
    startDate: localDate(2024, 1, 31),
    notes: 'family, "A"\r\nB',
    reminderDays: 2,
    reminderHour: 0,
    billingGaps: [{ endedOn: localDate(2024, 2, 29), resumedOn: localDate(2024, 5, 1) }],
    priceHistory: [{ amount: 8, currency: 'EUR', until: localDate(2024, 6, 30) }],
  });
  for (const sub of [
    base,
    { ...base, status: 'Paused' as const },
    { ...base, status: 'Archived' as const, isArchived: true },
    {
      ...base,
      trialStartedAt: localDate(2024, 1, 1),
      trialEndsAt: base.startDate,
      cancelledAt: localDate(2024, 1, 10),
      endDate: localDate(2024, 1, 30),
      endDateBeforeCancel: localDate(2024, 12, 31),
    },
  ]) {
    const result = parseBackup('\uFEFF' + generateCSV([sub], 'system', true));
    expect(result.errors).toEqual([]);
    const restored = result.rows[0].sub,
      now = new Date(2024, 9, 15);
    expect(restored).toMatchObject({
      status: sub.status,
      reminderHour: 0,
      notes: base.notes,
      createdAt: sub.createdAt,
      billingGaps: base.billingGaps,
    });
    expect(countPaymentsMade(restored, now)).toBe(countPaymentsMade(sub, now));
    expect(calculateTotalSpent(restored, now)).toBe(calculateTotalSpent(sub, now));
    expect(toListItem(restored, now)).toEqual(toListItem(sub, now));
  }
});
it('requires an explicit order for ambiguous legacy dates and isolates a bad row', () => {
  const text =
    header + '\r\nExample,12,USD,Monthly,1,03/04/2026\r\nInvalid,12,USD,Monthly,32,2026-01-01';
  expect(parseBackup(text).needsDateOrder).toBe(true);
  const result = parseBackup(text, 'DMY');
  expect(result.rows[0].sub.startDate).toBe(localDate(2026, 4, 3));
  expect(result.errors[0].row).toBe(3);
});
it('rejects broken quoting, duplicate headers and edited history', () => {
  expect(() => readCSV('a,b\n"unfinished')).toThrow(/Unclosed/);
  expect(() => parseBackup('Amount,amount\n1,2')).toThrow(/repeated/);
  const backup = generateCSV(
    [
      makeSubscription({
        priceHistory: [{ amount: 5, currency: 'USD', until: localDate(2024, 1, 1) }],
      }),
    ],
    'system',
    true
  );
  expect(parseBackup(backup.replace('5 USD until', '7 USD until')).errors[0].message).toMatch(
    /disagree/
  );
});
