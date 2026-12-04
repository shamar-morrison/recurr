import { insertRestored } from '../firestoreRestore';
import { makeSubscription } from '@/src/test-utils/makeSubscription';
import type { Candidate } from '../preview';

// Minimal transaction double: buffer writes until the transaction function
// completes. Exercise the actual adapter's document paths, payload and guards.
const mockDocs = new Map<string, Record<string, unknown>>();
let mockUid = 'destination';
jest.mock('@/src/lib/firebase', () => ({
  firestore: {},
  isFirebaseConfigured: () => true,
  getFirebaseAuth: () => ({ currentUser: { uid: mockUid } }),
}));
jest.mock('@/src/features/notifications/notificationService', () => ({}));
jest.mock('firebase/firestore', () => ({
  doc: (_: unknown, ...parts: string[]) => parts.join('/'),
  runTransaction: async (_: unknown, cb: (tx: unknown) => Promise<void>) => {
    const writes = new Map<string, Record<string, unknown>>();
    await cb({
      get: async (key: string) => ({
        exists: () => mockDocs.has(key),
        data: () => mockDocs.get(key),
      }),
      set: (key: string, v: Record<string, unknown>) => writes.set(key, v),
    });
    for (const [k, v] of writes) mockDocs.set(k, v);
  },
}));
const sub = makeSubscription({
  id: 'original',
  localOriginId: 'local_prior',
  category: 'Books',
  serviceName: 'Reading',
  notificationId: 'old-device-id',
});
const row: Candidate = {
  row: 2,
  sourceId: sub.id,
  sub,
  legacy: false,
  verdict: 'new',
  detail: '',
  createCategory: 'Books',
};
beforeEach(() => {
  mockDocs.clear();
  mockUid = 'destination';
});
it('writes the category and subscription together under the destination uid and preserves creation time', async () => {
  await insertRestored('destination', [row], 0);
  expect(mockDocs.size).toBe(3);
  const stored = mockDocs.get('users/destination/subscriptions/original');
  expect(stored).toMatchObject({
    createdAt: sub.createdAt,
    localOriginId: 'local_prior',
    notificationId: null,
    category: 'Books',
  });
  expect(stored).not.toHaveProperty('userId');
  await expect(
    insertRestored('destination', [{ ...row, sub: { ...sub, amount: 80 } }], 1)
  ).rejects.toThrow(/changed/);
  expect(mockDocs.get('users/destination/subscriptions/original')?.amount).toBe(sub.amount);
});
it('aborts stale or cross-account imports without writing anything', async () => {
  await expect(insertRestored('destination', [row], 1)).rejects.toThrow(/changed/);
  mockUid = 'someone-else';
  await expect(insertRestored('destination', [row], 0)).rejects.toThrow(/Sign in/);
  expect(mockDocs.size).toBe(0);
});
