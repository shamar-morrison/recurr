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
