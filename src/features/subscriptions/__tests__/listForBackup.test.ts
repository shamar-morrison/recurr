import AsyncStorage from '@react-native-async-storage/async-storage';
import { getDocsFromServer } from 'firebase/firestore';
import { makeSubscription } from '@/src/test-utils/makeSubscription';
import { listForBackup } from '../subscriptionsRepo';

jest.mock('firebase/firestore', () => ({ collection: jest.fn(), getDocsFromServer: jest.fn() }));
jest.mock('@/src/lib/firebase', () => ({ isFirebaseConfigured: () => true, firestore: {} }));

it('exports one copy after promotion, retaining unrelated offline rows and pending edits', async () => {
  const old = makeSubscription({ id: 'local_before' });
  const unsynced = makeSubscription({ id: 'local_other' });
  const pending = makeSubscription({ id: 'otherRemote', pendingSync: true, amount: 20 });
  await AsyncStorage.setItem('subscriptions:v1:user-1', JSON.stringify([old, unsynced, pending]));
  const remote = [
    { ...old, id: 'promoted', localOriginId: old.id },
    { ...pending, amount: 5 },
  ];
  (getDocsFromServer as jest.Mock).mockResolvedValue({
    docs: remote.map((s) => ({ id: s.id, data: () => s })),
  });
  const result = await listForBackup('user-1');
  expect(result.map((s) => s.id).sort()).toEqual(['local_other', 'otherRemote', 'promoted']);
  expect(result.find((s) => s.id === pending.id)?.amount).toBe(20);
});
