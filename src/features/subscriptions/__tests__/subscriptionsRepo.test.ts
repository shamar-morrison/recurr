import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  deleteSubscription,
  getSubscription,
  listSubscriptions,
  upsertSubscription,
} from '@/src/features/subscriptions/subscriptionsRepo';
import { makeSubscription } from '@/src/test-utils/makeSubscription';

// Firebase is mocked as unconfigured (jest.setup.ts), so these exercise the
// local AsyncStorage path, including field normalization on read.

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.spyOn(console, 'log').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('subscriptionsRepo (local store)', () => {
  it('creates a subscription with a local id and round-trips its fields', async () => {
    const { id: _id, createdAt: _c, updatedAt: _u, ...input } = makeSubscription({
      reminderDays: 3,
      reminderHour: 9,
      notes: 'family plan',
      paymentMethod: 'Credit Card',
    });
    const saved = await upsertSubscription('user-1', input);
    expect(saved.id).toMatch(/^local_/);

    const loaded = await getSubscription('user-1', saved.id);
    expect(loaded).toMatchObject({
      serviceName: 'Netflix',
      amount: 15.49,
      billingCycle: 'Monthly',
      startDate: input.startDate,
      reminderDays: 3,
      reminderHour: 9,
      notes: 'family plan',
      paymentMethod: 'Credit Card',
      status: 'Active',
    });
  });

  it('preserves createdAt across updates', async () => {
    const { id: _id, ...input } = makeSubscription();
    const created = await upsertSubscription('user-1', input);
    const updated = await upsertSubscription('user-1', { ...created, amount: 20 });
    expect(updated.createdAt).toBe(created.createdAt);
    expect((await getSubscription('user-1', created.id))?.amount).toBe(20);
  });

  it('lists and deletes subscriptions', async () => {
    const { id: _id, ...input } = makeSubscription();
    const a = await upsertSubscription('user-1', input);
    expect((await listSubscriptions('user-1')).map((s) => s.id)).toEqual([a.id]);
    await deleteSubscription('user-1', a.id);
    expect(await listSubscriptions('user-1')).toEqual([]);
  });
});
