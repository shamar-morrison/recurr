import AsyncStorage from '@react-native-async-storage/async-storage';
import { makeSubscription, localDate } from '@/src/test-utils/makeSubscription';
import { savePaymentDecision, upsertSubscription } from '../subscriptionsRepo';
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
