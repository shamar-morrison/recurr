import { generatePaymentHistory, countPaymentsMade } from '../subscriptionsUtils';
import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';

it('pages back from the latest charge on a long weekly schedule with a gap', () => {
  const sub = makeSubscription({
    billingCycle: 'Weekly',
    startDate: localDate(2020, 1, 1),
    billingGaps: [{ endedOn: localDate(2025, 1, 1), resumedOn: localDate(2026, 1, 1) }],
  });
  const options = { now: new Date(localDate(2026, 6, 1)), futureCount: 0 };
  const all = generatePaymentHistory(sub, { ...options, maxPastCount: Infinity });
  expect(countPaymentsMade(sub, options.now)).toBe(all.length);
  expect(all.length).toBeGreaterThan(200);
  for (const size of [100, 200])
    expect(generatePaymentHistory(sub, { ...options, maxPastCount: size })).toEqual(
      all.slice(-size)
    );
});
