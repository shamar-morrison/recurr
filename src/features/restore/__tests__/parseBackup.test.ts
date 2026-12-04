import { generateCSV } from '@/src/features/export/exportService';
import {
  calculateTotalSpent,
  countPaymentsMade,
  toListItem,
} from '@/src/features/subscriptions/subscriptionsUtils';
import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';
import { parseBackup } from '../parseBackup';
import { readCSV } from '../csv';
import { previewBackup } from '../preview';

jest.mock('expo-file-system', () => ({}));
jest.mock('expo-sharing', () => ({}));
const header = 'Service Name,Amount,Currency,Billing Cycle,Billing Day,Start Date';
it('recognizes an older local ID after restoring the promoted record from a backup', () => {
  const beforeSync = makeSubscription({ id: 'local_L' });
  const promoted = { ...beforeSync, id: 'remote_R', localOriginId: beforeSync.id };
  const backup = generateCSV([promoted], 'system', true);
  const current = parseBackup(backup);
  expect(current.errors).toEqual([]);
  const restored = previewBackup(current, [], [])[0].sub;
  const older = parseBackup(generateCSV([beforeSync], 'system', true));
  expect(previewBackup(older, [restored], [])[0].verdict).toBe('identical');
  // Earlier v2 exports had no alias column.
  const withoutAlias = backup.replace(',Local Origin ID\n', '\n').replace(/,local_L$/, '');
  expect(parseBackup(withoutAlias).rows[0].sub.localOriginId).toBeUndefined();
});

it('round-trips a stored zero-day reminder without flagging the row as changed', () => {
  const sub = makeSubscription({ reminderDays: 0 });
  const parsed = parseBackup(generateCSV([sub], 'system', true));
  expect(previewBackup(parsed, [sub], [])[0].verdict).toBe('identical');
});

it('reads a year-first system-formatted leap day without treating the month as the day', () => {
  const original = Date.prototype.toLocaleDateString;
  const formatter = jest.spyOn(Date.prototype, 'toLocaleDateString').mockImplementation(function (
    this: Date,
    _locale,
    options
  ) {
    return original.call(this, 'ja-JP', options);
  });
  try {
    const startDate = localDate(2024, 2, 29);
    const csv = generateCSV([makeSubscription({ startDate })], 'system');
    const parsed = parseBackup(csv);
    expect(parsed.errors).toEqual([]);
    expect(parsed.rows[0].sub.startDate).toBe(startDate);
  } finally {
    formatter.mockRestore();
  }
});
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
