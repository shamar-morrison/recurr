import AsyncStorage from '@react-native-async-storage/async-storage';
import { getDocs, getDoc } from 'firebase/firestore';
import { getSubscription, listSubscriptions } from '../subscriptionsRepo';
import { makeSubscription } from '@/src/test-utils/makeSubscription';

jest.mock('firebase/firestore', () => ({
  collection: jest.fn(),
  doc: jest.fn(),
  query: jest.fn(),
  orderBy: jest.fn(),
  where: jest.fn(),
  getDocs: jest.fn(),
  getDoc: jest.fn(),
}));
jest.mock('@/src/lib/firebase', () => ({ isFirebaseConfigured: () => true, firestore: {} }));
const uid = 'user-1',
  key = 'subscriptions:v1:user-1';
const sub = makeSubscription();
const remote = (s: typeof sub) => ({ id: s.id, exists: () => true, data: () => s });
beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
});
it.each(['{}', 'corrupt'])(
  'returns healthy online data without changing damaged cache %s',
  async (raw) => {
    await AsyncStorage.setItem(key, raw);
    (getDocs as jest.Mock).mockResolvedValue({ docs: [remote(sub)] });
    (getDoc as jest.Mock).mockResolvedValue(remote(sub));
    expect((await listSubscriptions(uid)).map((s) => s.id)).toEqual([sub.id]);
    expect((await getSubscription(uid, sub.id))?.serviceName).toBe(sub.serviceName);
    expect(await AsyncStorage.getItem(key)).toBe(raw);
  }
);
it('isolates an invalid cloud payment map on a cold list read', async () => {
  const invalid = { id: 'bad', data: () => ({ ...sub, paymentLogs: { 'not a day': {} } }) };
  (getDocs as jest.Mock).mockResolvedValue({ docs: [invalid, remote(sub)] });
  expect((await listSubscriptions(uid)).map((s) => s.id)).toEqual([sub.id]);
});
it('applies both server refreshes in order instead of treating the first as a user change', async () => {
  await AsyncStorage.setItem(key, JSON.stringify([sub]));
  (getDocs as jest.Mock)
    .mockResolvedValueOnce({ docs: [remote({ ...sub, notes: 'B' })] })
    .mockResolvedValueOnce({ docs: [remote({ ...sub, notes: 'C' })] });
  const [b, c] = await Promise.all([listSubscriptions(uid), listSubscriptions(uid)]);
  expect([b[0].notes, c[0].notes]).toEqual(['B', 'C']);
  expect(JSON.parse((await AsyncStorage.getItem(key))!)[0].notes).toBe('C');
});
it('shows a pending staged row instead of its cloud copy until the retry merges them', async () => {
  const staged = makeSubscription({ id: 'local_s', pendingSync: true });
  const cloud = {
    ...staged,
    id: 'synced_local_s',
    localOriginId: 'local_s',
    pendingSync: undefined,
  };
  (getDocs as jest.Mock).mockResolvedValue({ docs: [remote(cloud)] });
  await AsyncStorage.setItem(key, JSON.stringify([staged]));
  expect((await listSubscriptions(uid)).map((s) => s.id)).toEqual(['local_s']);
  await AsyncStorage.setItem(key, JSON.stringify([{ ...staged, pendingSync: false }]));
  expect((await listSubscriptions(uid)).map((s) => s.id)).toEqual(['synced_local_s']);
});
