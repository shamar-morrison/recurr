import AsyncStorage from '@react-native-async-storage/async-storage';
import { makeSubscription, localDate } from '@/src/test-utils/makeSubscription';
import { getSubscription, savePaymentDecision, upsertSubscription } from '../subscriptionsRepo';
import type { PaymentEdit } from '../paymentDecisions';
import type { Subscription } from '../types';

const mockRecords = new Map<string, Subscription>();
let mockOnline = true;
jest.mock('@/src/lib/firebase', () => ({
  isFirebaseConfigured: () => true,
  firestore: {},
  getFirebaseAuth: () => ({ currentUser: { uid: 'user-1' } }),
}));
jest.mock('firebase/firestore', () => ({
  doc: (_: unknown, ...parts: string[]) => parts.join('/'),
  collection: jest.fn(),
  deleteField: () => null,
  addDoc: async (_: unknown, value: Subscription) => {
    if (!mockOnline) throw Error('offline');
    mockRecords.set('users/user-1/subscriptions/promoted', value);
    return { id: 'promoted' };
  },
  runTransaction: async (_: unknown, body: (tx: unknown) => Promise<unknown>) => {
    if (!mockOnline) throw Error('offline');
    return body({
      get: async (key: string) => ({
        exists: () => mockRecords.has(key),
        data: () => mockRecords.get(key),
      }),
      set: (key: string, fields: Partial<Subscription>) =>
        Object.assign(mockRecords.get(key)!, fields),
      update: (key: string, fields: Record<string, unknown>) => {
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
  const server = mockRecords.get('users/user-1/subscriptions/promoted')!;
  expect(synced.id).toBe('promoted');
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
