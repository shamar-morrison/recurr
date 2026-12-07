import { generateCSV } from '@/src/features/export/exportService';
import { makeSubscription } from '@/src/test-utils/makeSubscription';
import { parseBackup } from '../parseBackup';
import { previewBackup } from '../preview';
import { restoreSelection, type RestoreStore } from '../restore';
import type { Subscription } from '@/src/features/subscriptions/types';

jest.mock('expo-file-system', () => ({}));
jest.mock('expo-sharing', () => ({}));

it('resumes a partially committed backup and does nothing on a third import', async () => {
  const original = Array.from({ length: 32 }, (_, i) =>
    makeSubscription({ id: `s${i}`, serviceName: `Plan ${i}`, reminderDays: 2 })
  );
  const parsed = parseBackup(generateCSV(original, 'system', true));
  const saved: Subscription[] = [];
  let offline = true;
  const store: RestoreStore = {
    account: () => 'u',
    limit: () => Infinity,
    read: async () => ({ subscriptions: saved, categories: [], revision: 0 }),
    insert: async (_, chunk) => {
      if (saved.length && offline) throw Error('Connection lost');
      saved.push(...chunk.map((r) => r.sub));
    },
    reminder: jest.fn(async () => {}),
  };
  const run = () =>
    restoreSelection(store, 'u', parsed, previewBackup(parsed, saved, []), new Map());
  expect(await run()).toMatchObject({ added: 30, stopped: 'Connection lost' });
  offline = false;
  expect(await run()).toMatchObject({ added: 2 });
  expect(await run()).toMatchObject({ added: 0 });
  expect(saved.map((s) => s.id)).toEqual(original.map((s) => s.id));
  expect(store.reminder).toHaveBeenCalledTimes(32);
});

it('restores a split exactly, and an old backup without split columns as not shared', () => {
  const subs = [
    makeSubscription({ id: 'eq', serviceName: 'Spotify', split: { people: 4, myPercent: null } }),
    makeSubscription({ id: 'cu', serviceName: 'YouTube', split: { people: 2, myPercent: 30 } }),
    makeSubscription({ id: 'no', serviceName: 'Netflix' }),
  ];
  const csv = generateCSV(subs, 'system', true);
  const parsed = parseBackup(csv);
  expect(parsed.errors).toEqual([]);
  expect(parsed.rows.map((r) => r.sub.split)).toEqual([
    { people: 4, myPercent: null },
    { people: 2, myPercent: 30 },
    undefined,
  ]);
  // A re-import of the same file is identical; a changed split is a conflict.
  expect(previewBackup(parsed, subs, []).map((c) => c.verdict)).toEqual([
    'identical',
    'identical',
    'identical',
  ]);
  const changed = [{ ...subs[0], split: { people: 3, myPercent: null } }, ...subs.slice(1)];
  expect(previewBackup(parsed, changed, [])[0].verdict).toBe('conflict');
  // Either direction: a split only in the backup, or only on the device.
  const unsplit = [{ ...subs[0], split: undefined }, ...subs.slice(1)];
  expect(previewBackup(parsed, unsplit, [])[0]).toMatchObject({
    verdict: 'conflict',
    detail: expect.stringContaining('split'),
  });
  const deviceOnly = [...subs.slice(0, 2), { ...subs[2], split: { people: 2, myPercent: null } }];
  expect(previewBackup(parsed, deviceOnly, [])[2].verdict).toBe('conflict');

  // Drop the three split columns, as in a backup from before shared costs.
  const [header, ...rows] = csv.split('\n');
  const cols = header.split(',');
  const at = cols.indexOf('Split People');
  const old = [header, ...rows]
    .map((line) => {
      const cells = line.split(',');
      cells.splice(at, 3);
      return cells.join(',');
    })
    .join('\n');
  expect(parseBackup(old).rows.map((r) => r.sub.split)).toEqual([undefined, undefined, undefined]);
});

it('rejects a split outside the limits, or a share without a head count', () => {
  const csv = generateCSV(
    [makeSubscription({ id: 'a', split: { people: 4, myPercent: null } })],
    'system',
    true
  );
  const [header, row] = csv.split('\n');
  const at = header.split(',').indexOf('Split People');
  const withCells = (people: string, percent: string) => {
    const cells = row.split(',');
    cells.splice(at, 2, people, percent);
    return `${header}\n${cells.join(',')}`;
  };
  expect(parseBackup(withCells('1', '')).errors[0].message).toMatch(/Split people/);
  expect(parseBackup(withCells('3', '100')).errors[0].message).toMatch(/My share %/);
  expect(parseBackup(withCells('', '40')).errors[0].message).toBe('My Share % needs Split People.');
});

it('keeps the id an unshared spreadsheet row had before shared costs', () => {
  const csv =
    'Service Name,Amount,Currency,Billing Cycle,Billing Day,Start Date\nNetflix,15.49,USD,Monthly,5,2026-01-05';
  const [row] = previewBackup(parseBackup(csv, 'YMD' as never), [], []);
  // The id main gave this row: re-importing an already-restored sheet stays "identical".
  expect(row.sub.id).toBe('csv_sheet_7gd1e_1dyffo8_0');
});
