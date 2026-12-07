import { generateCSV, generateMarkdown } from '@/src/features/export/exportService';
import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';
import type { Subscription } from '@/src/features/subscriptions/types';

jest.mock('expo-file-system', () => ({ File: jest.fn(), Paths: { cache: '' } }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(), shareAsync: jest.fn() }));

const trial = makeSubscription({
  id: 't1',
  trialStartedAt: localDate(2026, 3, 10),
  trialEndsAt: localDate(2026, 3, 24),
  startDate: localDate(2026, 3, 24),
});
const plain = makeSubscription({ id: 'p1', serviceName: 'Spotify' });

it('includes previously missing billing state in portable backups without device handles', () => {
  const csv = generateCSV(
    [
      {
        ...plain,
        status: 'Paused',
        notificationId: 'private-handle',
        endDateBeforeCancel: localDate(2028, 2, 29),
        billingGaps: [{ endedOn: localDate(2024, 1, 31), resumedOn: localDate(2024, 3, 2) }],
      },
    ],
    'system',
    true
  );
  expect(csv).toContain('Backup Version,Status,Creation Day');
  expect(csv).toContain(',2,Paused,');
  expect(csv).toContain('2028-02-29');
  expect(csv).toContain('2024-01-31');
  expect(csv).not.toContain('private-handle');
});

describe('generateCSV', () => {
  it('appends trial columns after the existing ones', () => {
    const [header] = generateCSV([trial], 'DD/MM/YYYY').split('\n');
    const cols = header.split(',');
    expect(cols.slice(-9, -3)).toEqual([
      'Created At',
      'Updated At',
      'Trial Started',
      'Trial Ends',
      'Price History',
      'Cancelled At',
    ]);
    expect(cols[0]).toBe('ID'); // existing positions unchanged
    expect(cols[7]).toBe('Start Date');
  });

  it('writes trial dates for trials and blanks otherwise', () => {
    const [, trialRow, plainRow] = generateCSV([trial, plain], 'DD/MM/YYYY').split('\n');
    // Trial Started, Trial Ends, then an empty Price History
    expect(trialRow.endsWith(',10/03/2026,24/03/2026,,,,,')).toBe(true);
    expect(plainRow.endsWith(',,,,,,,')).toBe(true);
  });
});

describe('generateMarkdown', () => {
  it('adds a Trial Ends column', () => {
    const md = generateMarkdown([trial, plain]);
    expect(md).toContain('| Payment Method | Trial Ends |');
    const rows = md
      .split('\n')
      .filter((l) => l.startsWith('| Netflix') || l.startsWith('| Spotify'));
    expect(rows[0]).toContain(new Date(localDate(2026, 3, 24)).toLocaleDateString());
    expect(rows[1].trim().endsWith('| - |')).toBe(true);
  });
});

describe('generateCSV price history', () => {
  it('appends a Price History column listing previous prices', () => {
    const changed = makeSubscription({
      id: 'c1',
      amount: 17.99,
      priceHistory: [
        { amount: 13.99, currency: 'USD', until: localDate(2025, 6, 10) },
        { amount: 15.49, currency: 'USD', until: localDate(2026, 1, 10) },
      ],
    });
    const [header, row, plainRow] = generateCSV([changed, plain], 'DD/MM/YYYY').split('\n');
    expect(header.split(',').at(-5)).toBe('Price History');
    expect(row.endsWith(',13.99 USD until 10/06/2025; 15.49 USD until 10/01/2026,,,,')).toBe(true);
    expect(plainRow.endsWith(',')).toBe(true);
  });
});

describe('generateCSV cancellation', () => {
  it('appends a Cancelled At column after Price History', () => {
    const cancelled = makeSubscription({
      id: 'x1',
      endDate: localDate(2026, 4, 9),
      cancelledAt: localDate(2026, 3, 15),
    });
    const [header, row, plainRow] = generateCSV([cancelled, plain], 'DD/MM/YYYY').split('\n');
    expect(header.split(',').slice(-5, -3)).toEqual(['Price History', 'Cancelled At']);
    expect(row.endsWith(',15/03/2026,,,')).toBe(true);
    expect(plainRow.endsWith(',')).toBe(true);
  });
});

describe('shared costs', () => {
  const shared = (split: Subscription['split']) =>
    makeSubscription({ serviceName: 'Spotify', amount: 22.99, split });

  it('appends the head count, custom share and your share', () => {
    const [header, equal, custom, solo] = generateCSV(
      [shared({ people: 4, myPercent: null }), shared({ people: 2, myPercent: 30 }), shared(null)],
      'DD/MM/YYYY'
    ).split('\n');
    expect(header.split(',').slice(-3)).toEqual(['Split People', 'My Share %', 'My Share']);
    expect(equal.endsWith(',4,,5.75')).toBe(true);
    expect(custom.endsWith(',2,30,6.9')).toBe(true);
    expect(solo.endsWith(',,,')).toBe(true);
  });

  it('rounds your share the same way in the CSV and the report', () => {
    const half = shared({ people: 2, myPercent: null });
    half.amount = 2.67;
    const csvShare = generateCSV([half], 'DD/MM/YYYY').split('\n')[1].split(',').at(-1);
    expect(generateMarkdown([half])).toContain(
      `| USD ${Number(csvShare).toFixed(2)} (split 2 ways) |`
    );
  });

  it('adds your share to the Markdown report', () => {
    const md = generateMarkdown([shared({ people: 4, myPercent: null }), shared(null)]);
    expect(md).toContain('| USD 5.75 (split 4 ways) |');
    expect(md).toMatch(/\| - \|\n\n/);
  });
});
