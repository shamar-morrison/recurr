import AsyncStorage from '@react-native-async-storage/async-storage';
import { makeSubscription, localDate } from '@/src/test-utils/makeSubscription';
import {
  getSubscription,
  savePaymentDecision,
  upsertSubscription,
  retryPendingSyncs,
  replaceSavedReminder,
} from '../subscriptionsRepo';
import { paymentDay, type PaymentEdit } from '../paymentDecisions';
import type { Subscription } from '../types';

const mockRecords = new Map<string, Subscription>();
let mockOnline = true;
let mockBeforeTx: (() => Promise<void>) | undefined;
jest.mock('@/src/lib/firebase', () => ({
  isFirebaseConfigured: () => true,
  firestore: {},
  getFirebaseAuth: () => ({ currentUser: { uid: 'user-1' } }),
}));
jest.mock('firebase/firestore', () => ({
  doc: (_: unknown, ...parts: string[]) => ({ id: parts.at(-1), path: parts.join('/') }),
  collection: jest.fn(),
  deleteField: () => null,
  runTransaction: async (_: unknown, body: (tx: unknown) => Promise<unknown>) => {
    if (!mockOnline) throw Error('offline');
    if (mockBeforeTx) {
      const gate = mockBeforeTx;
      mockBeforeTx = undefined;
      await gate();
    }
    return body({
      get: async ({ path: key }: { path: string }) => ({
        exists: () => mockRecords.has(key),
        data: () => mockRecords.get(key),
      }),
      set: ({ path: key }: { path: string }, fields: Partial<Subscription>) =>
        // Firestore stores a copy, never the caller's objects.
        mockRecords.set(key, {
          ...mockRecords.get(key),
          ...JSON.parse(JSON.stringify(fields)),
        } as Subscription),
      update: ({ path: key }: { path: string }, fields: Record<string, unknown>) => {
        const row = mockRecords.get(key)!;
        for (const [field, value] of Object.entries(fields)) {
          if (field.startsWith('paymentLogs.')) {
            row.paymentLogs ??= {};
            const day = field.slice('paymentLogs.'.length);
            if (value === null) delete row.paymentLogs[day];
            else row.paymentLogs[day] = value as NonNullable<Subscription['paymentLogs']>[string];
          } else Object.assign(row, { [field]: value });
        }
      },
    });
  },
}));

it('promotes an offline-created log once, preserves a remote edit on another day, and rejects a stale edit', async () => {
  await AsyncStorage.clear();
  mockOnline = false;
  const original = makeSubscription({ id: 'local_a', startDate: localDate(2024, 1, 1) });
  await upsertSubscription('user-1', original);
  const edit: PaymentEdit = {
    due: '2024-03-01',
    expected: null,
    next: { status: 'paid', amount: 3, currency: 'USD', paidOn: '2024-03-02', recordedAt: 5 },
  };
  await savePaymentDecision('user-1', 'local_a', edit);
  mockOnline = true;
  const synced = await upsertSubscription('user-1', original);
  const server = mockRecords.get(`users/user-1/subscriptions/${synced.id}`)!;
  expect(synced.id.startsWith('local_')).toBe(false);
  expect(server.paymentLogs?.[edit.due]).toEqual(edit.next);
  server.paymentLogs!['2024-02-01'] = { status: 'skipped', recordedAt: 15 };
  await savePaymentDecision('user-1', 'local_a', edit); // retry via the old route
  await expect(
    savePaymentDecision('user-1', synced.id, {
      ...edit,
      next: { status: 'skipped', recordedAt: 8 },
    })
  ).rejects.toThrow(/changed/);
  await savePaymentDecision('user-1', synced.id, { ...edit, expected: edit.next, next: null });
  expect(server.paymentLogs).toEqual({ '2024-02-01': { status: 'skipped', recordedAt: 15 } });
  expect(mockRecords.size).toBe(1);
});

it('returns a committed create after a disk failure and reuses its cloud ID on retry', async () => {
  mockOnline = true;
  mockRecords.clear();
  await AsyncStorage.clear();
  const orig = AsyncStorage.setItem as jest.Mock;
  const write = orig.getMockImplementation()!;
  orig.mockImplementationOnce(write).mockRejectedValueOnce(Error('disk full'));
  const sub = makeSubscription({ id: 'local_disk' });
  const saved = await upsertSubscription(sub.userId, sub);
  expect(mockRecords.size).toBe(1);
  expect(saved.id.startsWith('local_')).toBe(false);
  const pending = JSON.parse((await AsyncStorage.getItem('subscriptions:v1:user-1'))!);
  expect(pending[0]).toMatchObject({ id: sub.id, pendingSync: true });
  const [retry] = await retryPendingSyncs(sub.userId, pending);
  expect(retry.subscription.id).toBe(saved.id);
  expect(mockRecords.size).toBe(1);
  expect(
    JSON.parse((await AsyncStorage.getItem('subscriptions:v1:user-1'))!).map(
      (r: Subscription) => r.id
    )
  ).toEqual([saved.id]);
});

it('applies a payment logged on the staged row when its earlier create already landed', async () => {
  mockOnline = true;
  mockRecords.clear();
  await AsyncStorage.clear();
  const setItem = AsyncStorage.setItem as jest.Mock;
  setItem
    .mockImplementationOnce(setItem.getMockImplementation()!)
    .mockRejectedValueOnce(Error('disk full'));
  const sub = makeSubscription({ id: 'local_late', startDate: localDate(2024, 1, 1) });
  const saved = await upsertSubscription(sub.userId, sub);
  const server = mockRecords.get(`users/user-1/subscriptions/${saved.id}`)!;
  server.paymentLogs = { '2024-02-01': { status: 'skipped', recordedAt: 3 } };
  const log = { status: 'paid', amount: 3, currency: 'USD', paidOn: '2024-03-02', recordedAt: 5 };
  await savePaymentDecision(sub.userId, sub.id, {
    due: '2024-03-01',
    expected: null,
    next: log as PaymentEdit['next'],
  });
  const pending = JSON.parse((await AsyncStorage.getItem('subscriptions:v1:user-1'))!);
  const [retry] = await retryPendingSyncs(sub.userId, pending);
  const logs = { '2024-02-01': { status: 'skipped', recordedAt: 3 }, '2024-03-01': log };
  expect(retry.subscription).toMatchObject({ id: saved.id, paymentLogs: logs });
  expect(mockRecords.get(`users/user-1/subscriptions/${saved.id}`)?.paymentLogs).toEqual(logs);
  expect(mockRecords.size).toBe(1);
  const cached = JSON.parse((await AsyncStorage.getItem('subscriptions:v1:user-1'))!);
  expect(cached).toEqual([expect.objectContaining({ id: saved.id, paymentLogs: logs })]);
});

it('keeps undos from either copy and the committed reminder when retrying a landed create', async () => {
  mockOnline = true;
  mockRecords.clear();
  await AsyncStorage.clear();
  const setItem = AsyncStorage.setItem as jest.Mock;
  setItem
    .mockImplementationOnce(setItem.getMockImplementation()!)
    .mockRejectedValueOnce(Error('disk full'));
  const paid = (paidOn: string) =>
    ({ status: 'paid', amount: 3, currency: 'USD', paidOn, recordedAt: 1 }) as const;
  const sub = makeSubscription({
    id: 'local_undo',
    startDate: localDate(2024, 1, 1),
    notificationId: 'n1',
    paymentLogs: { '2024-02-01': paid('2024-02-01'), '2024-03-01': paid('2024-03-01') },
  });
  const saved = await upsertSubscription(sub.userId, sub);
  const server = mockRecords.get(`users/user-1/subscriptions/${saved.id}`)!;
  // Another device undoes March, logs January and holds the replacement reminder.
  delete server.paymentLogs!['2024-03-01'];
  server.paymentLogs!['2024-01-01'] = { status: 'skipped', recordedAt: 9 };
  server.notificationId = 'n2';
  // This device undoes February on the staged row.
  await savePaymentDecision(sub.userId, sub.id, {
    due: '2024-02-01',
    expected: paid('2024-02-01'),
    next: null,
  });
  const pending = JSON.parse((await AsyncStorage.getItem('subscriptions:v1:user-1'))!);
  const [retry] = await retryPendingSyncs(sub.userId, pending);
  const logs = { '2024-01-01': { status: 'skipped', recordedAt: 9 } };
  expect(retry.subscription).toMatchObject({
    id: saved.id,
    paymentLogs: logs,
    notificationId: 'n2',
  });
  expect(mockRecords.get(`users/user-1/subscriptions/${saved.id}`)).toMatchObject({
    paymentLogs: logs,
    notificationId: 'n2',
  });
});

it('keeps a remote undo after a retry whose cache write also failed', async () => {
  mockOnline = true;
  mockRecords.clear();
  await AsyncStorage.clear();
  const setItem = AsyncStorage.setItem as jest.Mock;
  const failFinalCacheWrite = () =>
    setItem
      .mockImplementationOnce(setItem.getMockImplementation()!)
      .mockRejectedValueOnce(Error('disk full'));
  const sub = makeSubscription({ id: 'local_twice', startDate: localDate(2024, 1, 1) });
  failFinalCacheWrite();
  const saved = await upsertSubscription(sub.userId, sub);
  await savePaymentDecision(sub.userId, sub.id, {
    due: '2024-02-01',
    expected: null,
    next: { status: 'skipped', recordedAt: 4 },
  });
  const read = async () => JSON.parse((await AsyncStorage.getItem('subscriptions:v1:user-1'))!);
  failFinalCacheWrite();
  await retryPendingSyncs(sub.userId, await read());
  const server = mockRecords.get(`users/user-1/subscriptions/${saved.id}`)!;
  expect(server.paymentLogs).toEqual({ '2024-02-01': { status: 'skipped', recordedAt: 4 } });
  delete server.paymentLogs!['2024-02-01']; // undone on another device
  const [retry] = await retryPendingSyncs(sub.userId, await read());
  expect(retry.subscription.paymentLogs).toEqual({});
  expect(server.paymentLogs).toEqual({});
});

it('revalidates a queued metadata retry after a foreground schedule edit commits', async () => {
  mockOnline = true;
  const sub = makeSubscription({ id: 'race', billingDay: 1, startDate: localDate(2024, 1, 1) });
  const pending = { ...sub, pendingSync: true, pendingScheduleChange: false };
  mockRecords.set('users/user-1/subscriptions/race', sub);
  await AsyncStorage.setItem('subscriptions:v1:user-1', JSON.stringify([pending]));
  let started!: () => void, release!: () => void;
  const waiting = new Promise<void>((r) => {
    started = r;
  });
  mockBeforeTx = () =>
    new Promise<void>((r) => {
      release = r;
      started();
    });
  const foreground = upsertSubscription(sub.userId, {
    ...pending,
    startDate: localDate(2024, 1, 8),
    billingDay: 8,
  });
  await waiting;
  const retry = retryPendingSyncs(sub.userId, [pending]);
  release();
  await foreground;
  expect(await retry).toEqual([]);
  expect(mockRecords.get('users/user-1/subscriptions/race')?.billingDay).toBe(8);
});

it('rejects a stale trial reminder when today was logged after scheduling', async () => {
  mockOnline = true;
  const saved = makeSubscription({ id: 'trial' });
  const today = paymentDay(new Date());
  mockRecords.set('users/user-1/subscriptions/trial', {
    ...saved,
    paymentLogs: { [today]: { status: 'skipped', recordedAt: Date.now() } },
  });
  await expect(replaceSavedReminder(saved, 'stale')).rejects.toThrow('Reminder settings changed');
  expect(mockRecords.get('users/user-1/subscriptions/trial')?.notificationId).not.toBe('stale');
});

it('serializes offline cache changes for different rows in the same account', async () => {
  const rows = ['local_a', 'local_b'].map((id) =>
    makeSubscription({ id, startDate: localDate(2024, 1, 1) })
  );
  mockOnline = false;
  await AsyncStorage.setItem('subscriptions:v1:user-1', JSON.stringify(rows));
  const edit: PaymentEdit = {
    due: '2024-03-01',
    expected: null,
    next: { status: 'skipped', recordedAt: 2 },
  };
  await Promise.all(rows.map((r) => savePaymentDecision(r.userId, r.id, edit)));
  for (const row of rows)
    expect((await getSubscription(row.userId, row.id))?.paymentLogs?.[edit.due]).toEqual(edit.next);
});

it('takes schedules and logs from the committed transaction, not a stale cache', async () => {
  const local = makeSubscription({ id: 'remote', startDate: localDate(2024, 1, 1), billingDay: 1 });
  const key = 'users/user-1/subscriptions/remote';
  const fresh = {
    ...local,
    startDate: localDate(2024, 1, 8),
    billingStartDay: '2024-01-08',
    billingDay: 8,
    paymentLogs: { '2024-01-08': { status: 'skipped' as const, recordedAt: 1 } },
  };
  await AsyncStorage.setItem('subscriptions:v1:user-1', JSON.stringify([local]));
  mockRecords.set(key, fresh);
  mockOnline = true;
  const result = await upsertSubscription(local.userId, { ...local, notes: 'just notes' });
  expect(result).toMatchObject({
    notes: 'just notes',
    billingDay: 8,
    paymentLogs: fresh.paymentLogs,
  });
  expect(mockRecords.get(key)?.billingDay).toBe(8);
  expect((await getSubscription(local.userId, local.id))?.paymentLogs).toEqual(fresh.paymentLogs);

  const next = { ...result, startDate: localDate(2024, 1, 15), billingDay: 15 };
  mockOnline = false;
  await expect(upsertSubscription(local.userId, next)).rejects.toThrow(/verify/);
  mockOnline = true;
  await expect(upsertSubscription(local.userId, next)).rejects.toThrow(/conflicts/);
  // Another device undoes the charge: the stale cache must not veto the edit.
  mockRecords.set(key, { ...fresh, paymentLogs: {} });
  await expect(upsertSubscription(local.userId, next)).resolves.toMatchObject({
    billingDay: 15,
    paymentLogs: {},
  });
  expect((await getSubscription(local.userId, local.id))?.paymentLogs).toEqual({});
});

it('writes the split on a metadata edit and clears it when turned off', async () => {
  const local = makeSubscription({ id: 'shared', startDate: localDate(2024, 1, 1), billingDay: 1 });
  const key = 'users/user-1/subscriptions/shared';
  await AsyncStorage.setItem('subscriptions:v1:user-1', JSON.stringify([local]));
  mockRecords.set(key, local);
  mockOnline = true;
  await upsertSubscription(local.userId, { ...local, split: { people: 3, myPercent: null } });
  expect(mockRecords.get(key)?.split).toEqual({ people: 3, myPercent: null });
  await upsertSubscription(local.userId, { ...local, split: null });
  expect(mockRecords.get(key)?.split).toBeNull();
});
