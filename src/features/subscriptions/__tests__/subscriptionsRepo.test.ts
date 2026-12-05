import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  deleteSubscription,
  getSubscription,
  listSubscriptions,
  upsertSubscription,
} from '@/src/features/subscriptions/subscriptionsRepo';
import { localDate as localDate2, makeSubscription } from '@/src/test-utils/makeSubscription';
import { displayTrialStart } from '../billingCalendar';
import { paymentDay } from '../paymentDecisions';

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
  it('preserves the displayed trial start when an end-only edit changes the reference zone', async () => {
    const first = Date.parse('2024-03-31T00:00:00+14:00'),
      start = Date.parse('2024-03-24T00:00:00+14:00');
    const sub = makeSubscription({
      startDate: first,
      billingStartDay: '2024-03-31',
      trialStartedAt: start,
      trialEndsAt: first,
    });
    await AsyncStorage.setItem('subscriptions:v1:user-1', JSON.stringify([sub]));
    expect(paymentDay(displayTrialStart(sub)!)).toBe('2024-03-24');
    const changed = localDate2(2024, 4, 1);
    await upsertSubscription(sub.userId, { ...sub, startDate: changed, trialEndsAt: changed });
    const reopened = await getSubscription(sub.userId, sub.id);
    expect(reopened?.billingStartDay).toBe('2024-04-01');
    expect(paymentDay(displayTrialStart(reopened!)!)).toBe('2024-03-24');
  });
  it('preserves a damaged row for recovery and keeps other rows readable and editable', async () => {
    const good = makeSubscription({ id: 'good', billingStartDay: '2024-02-31' });
    const invalid = { ...good, id: 'bad', paymentLogs: { 'bad date': { status: 'skipped' } } };
    await AsyncStorage.setItem('subscriptions:v1:user-1', JSON.stringify([invalid, good]));
    expect((await listSubscriptions('user-1')).map((r) => r.id)).toEqual(['good']);
    expect((await getSubscription('user-1', 'good'))?.billingStartDay).toBeUndefined();
    await upsertSubscription('user-1', { ...good, notes: 'edit' });
    expect(JSON.parse((await AsyncStorage.getItem('subscriptions:v1:user-1'))!)).toContainEqual(
      invalid
    );
  });
  it('creates a subscription with a local id and round-trips its fields', async () => {
    const {
      id: _id,
      createdAt: _c,
      updatedAt: _u,
      ...input
    } = makeSubscription({
      reminderDays: 3,
      reminderHour: 9,
      notes: 'family plan',
      billingGaps: [{ endedOn: localDate2(2026, 1, 9), resumedOn: localDate2(2026, 3, 15) }],
      paymentMethod: 'Credit Card',
    });
    const saved = await upsertSubscription('user-1', input);
    expect(saved.id).toMatch(/^local_/);

    const loaded = await getSubscription('user-1', saved.id);
    expect(loaded).toMatchObject({
      serviceName: 'Netflix',
      billingGaps: input.billingGaps,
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

describe('cancellation fields', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('round-trips cancelledAt and the end date it replaced', async () => {
    const { id: _id, ...input } = makeSubscription({
      endDate: localDate2(2026, 4, 9),
      cancelledAt: 1234,
      endDateBeforeCancel: localDate2(2026, 12, 31),
    });
    const saved = await upsertSubscription('user-1', input);
    const loaded = await getSubscription('user-1', saved.id);
    expect(loaded).toMatchObject({
      cancelledAt: 1234,
      endDateBeforeCancel: localDate2(2026, 12, 31),
    });
  });

  it('reads rows without them as null', async () => {
    const { id: _id, ...input } = makeSubscription();
    const saved = await upsertSubscription('user-1', input);
    const loaded = await getSubscription('user-1', saved.id);
    expect(loaded?.cancelledAt).toBeNull();
    expect(loaded?.endDateBeforeCancel).toBeNull();
  });
});
