import { makeSubscription } from '@/src/test-utils/makeSubscription';
import { displayEndDay, displayStartDay } from '../billingCalendar';
import { paymentDay } from '../paymentDecisions';

it('displays the pinned start day when the saved instant falls on another day here', () => {
  // Midnight April 1 in Tokyo is still March 31 in the suite's New York zone.
  const sub = makeSubscription({
    startDate: Date.parse('2024-04-01T00:00:00+09:00'),
    billingStartDay: '2024-04-01',
    endDate: Date.parse('2024-06-30T00:00:00+09:00'),
    billingEndDay: '2024-06-30',
  });
  expect(paymentDay(displayStartDay(sub)!)).toBe('2024-04-01');
  expect(paymentDay(displayEndDay(sub)!)).toBe('2024-06-30');
  expect(paymentDay(displayStartDay({ startDate: sub.startDate })!)).toBe('2024-03-31');
});
