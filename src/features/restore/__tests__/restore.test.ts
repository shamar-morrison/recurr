import { makeSubscription } from '@/src/test-utils/makeSubscription';
import type { ParsedBackup } from '../parseBackup';
import { previewBackup } from '../preview';
import { restoreSelection, type RestoreStore } from '../restore';
const sub = makeSubscription({ id: 'a', reminderDays: 1 });
const file: ParsedBackup = {
  errors: [],
  legacy: false,
  needsDateOrder: false,
  rows: [{ row: 2, sub, legacy: false, sourceId: 'a' }],
};
const rows = previewBackup(file, [], []);
const store = (): RestoreStore => ({
  account: () => 'u',
  limit: () => 3,
  read: jest.fn(async () => ({ subscriptions: [], categories: [], revision: 0 })),
  insert: jest.fn(async () => {}),
  reminder: jest.fn(async () => {}),
});
it('reports scheduling separately and skips an already committed row on retry', async () => {
  const s = store();
  jest.mocked(s.reminder).mockRejectedValueOnce(Error());
  expect(await restoreSelection(s, 'u', file, rows, new Map())).toMatchObject({
    added: 1,
    reminderFailures: [sub],
  });
  jest.mocked(s.read).mockResolvedValue({ subscriptions: [sub], categories: [], revision: 1 });
  expect(await restoreSelection(s, 'u', file, rows, new Map())).toMatchObject({
    added: 0,
    skipped: 1,
  });
  expect(s.insert).toHaveBeenCalledTimes(1);
  expect(s.reminder).toHaveBeenCalledTimes(1);
});
it('never schedules on failed writes and checks sign-in, conflicts and capacity again', async () => {
  const s = store();
  jest.mocked(s.insert).mockRejectedValueOnce(Error('offline'));
  expect((await restoreSelection(s, 'u', file, rows, new Map())).stopped).toBe('offline');
  expect(s.reminder).not.toHaveBeenCalled();
  s.limit = () => 0;
  expect((await restoreSelection(s, 'u', file, rows, new Map())).stopped).toMatch(/slots/);
  jest
    .mocked(s.read)
    .mockResolvedValue({ subscriptions: [{ ...sub, amount: 999 }], categories: [], revision: 0 });
  expect((await restoreSelection(s, 'u', file, rows, new Map())).stopped).toMatch(/changed/);
  s.account = () => 'other';
  expect((await restoreSelection(s, 'u', file, rows, new Map())).stopped).toMatch(/Account/);
  expect(s.insert).toHaveBeenCalledTimes(1);
});
