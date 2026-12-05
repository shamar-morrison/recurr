import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  getSubscription,
  savePaymentDecision,
  upsertSubscription,
  deleteSubscription,
} from '../subscriptionsRepo';
import { makeSubscription, localDate } from '@/src/test-utils/makeSubscription';
import type { PaymentEdit } from '../paymentDecisions';

beforeEach(async () => {
  await AsyncStorage.clear();
});
const base = makeSubscription({ startDate: localDate(2024, 1, 31) });
const edit: PaymentEdit = {
  due: '2024-03-31',
  expected: null,
  next: { status: 'paid', amount: 9, currency: 'USD', paidOn: '2024-04-02', recordedAt: 100 },
};
it('keeps independent occurrence edits, detects stale changes, and removes logs with the subscription', async () => {
  await upsertSubscription(base.userId, base);
  await Promise.all([
    savePaymentDecision(base.userId, base.id, edit),
    savePaymentDecision(base.userId, base.id, {
      ...edit,
      due: '2024-02-29',
      next: { status: 'skipped', recordedAt: 101 },
    }),
  ]);
  await savePaymentDecision(base.userId, base.id, edit); // retry
  await upsertSubscription(base.userId, { ...base, notes: 'unrelated edit' });
  expect(Object.keys((await getSubscription(base.userId, base.id))!.paymentLogs!)).toHaveLength(2);
  await expect(
    savePaymentDecision(base.userId, base.id, {
      ...edit,
      next: { status: 'skipped', recordedAt: 102 },
    })
  ).rejects.toThrow(/changed/);
  await savePaymentDecision(base.userId, base.id, { ...edit, expected: edit.next, next: null });
  expect((await getSubscription(base.userId, base.id))!.paymentLogs![edit.due]).toBeUndefined();
  await deleteSubscription(base.userId, base.id);
  await expect(savePaymentDecision(base.userId, base.id, edit)).rejects.toThrow(/no longer exists/);
});
it('rejects non-occurrences, future and invalid values without persisting a log', async () => {
  await upsertSubscription(base.userId, base);
  for (const due of ['2024-04-02', '2024-02-31', '2099-01-31'])
    await expect(savePaymentDecision(base.userId, base.id, { ...edit, due })).rejects.toThrow();
  await expect(
    savePaymentDecision(base.userId, base.id, {
      ...edit,
      next: { status: 'paid', amount: -1, currency: 'USD', paidOn: '2024-03-31', recordedAt: 1 },
    })
  ).rejects.toThrow();
  expect((await getSubscription(base.userId, base.id))!.paymentLogs).toBeUndefined();
});
