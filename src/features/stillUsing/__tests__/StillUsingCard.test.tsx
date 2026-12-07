import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';

import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';
import type { ScheduledCharge } from '@/src/features/subscriptions/subscriptionsUtils';
import { describeCheck, LEAVE_MS, StillUsingCard } from '../StillUsingCard';
import type { StillUsingCheck } from '../stillUsing';

jest.mock('@/src/context/ThemeContext', () => {
  const { LightColors } = jest.requireActual('@/constants/colors');
  return { useTheme: () => ({ colors: LightColors }) };
});

const charge = (amount: number, currency = 'USD', fullAmount = amount): ScheduledCharge => ({
  date: new Date(localDate(2026, 6, 20)),
  day: '2026-06-20',
  trialEnd: false,
  status: 'upcoming',
  amount,
  fullAmount,
  currency,
});
beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const finishTap = () => act(() => jest.advanceTimersByTime(LEAVE_MS));

const check = (
  id: string,
  reason: StillUsingCheck['reason'],
  over: Partial<Parameters<typeof makeSubscription>[0]> = {}
): StillUsingCheck => ({
  sub: makeSubscription({ id, serviceName: id === 'n' ? 'Netflix' : 'Adobe', ...over }),
  reason,
  charge: charge(15.49),
});

it('says nothing when nothing is due', async () => {
  await render(
    <StillUsingCard checks={[]} onKeep={jest.fn()} onNotAnymore={jest.fn()} onLater={jest.fn()} />
  );
  expect(screen.queryByTestId('stillUsingCard')).toBeNull();
});

it.each([
  ['stillUsingKeep', 'onKeep'],
  ['stillUsingNo', 'onNotAnymore'],
  ['stillUsingLater', 'onLater'],
] as const)(
  'asks about the first one, counts the rest, and %s passes its answer on',
  async (button, prop) => {
    const handlers = { onKeep: jest.fn(), onNotAnymore: jest.fn(), onLater: jest.fn() };
    await render(
      <StillUsingCard checks={[check('n', 'checkin'), check('a', 'renewal')]} {...handlers} />
    );
    expect(screen.getByText('Still using Netflix?')).toBeTruthy();
    expect(screen.getByTestId('stillUsingCount')).toHaveTextContent('1 of 2');
    await fireEvent.press(screen.getByTestId(button));
    await finishTap();
    expect(handlers[prop]).toHaveBeenCalledWith('n');
    expect(Object.values(handlers).flatMap((h) => h.mock.calls)).toHaveLength(1);
  }
);

it('waits for the tap to finish before answering, and takes one answer', async () => {
  const handlers = { onKeep: jest.fn(), onNotAnymore: jest.fn(), onLater: jest.fn() };
  const { rerender } = await render(
    <StillUsingCard checks={[check('n', 'checkin')]} {...handlers} />
  );
  await fireEvent.press(screen.getByTestId('stillUsingLater'));
  // The card stays put while the finger lifts, so the list can't move under it.
  expect(handlers.onLater).not.toHaveBeenCalled();
  expect(screen.getByTestId('stillUsingKeep')).toBeDisabled();
  await fireEvent.press(screen.getByTestId('stillUsingKeep'));
  await finishTap();
  expect(handlers.onLater).toHaveBeenCalledTimes(1);
  expect(handlers.onKeep).not.toHaveBeenCalled();
  // Asked again about the same one later: its buttons work again.
  await rerender(<StillUsingCard checks={[check('n', 'checkin')]} {...handlers} />);
  expect(screen.getByTestId('stillUsingKeep')).not.toBeDisabled();
});

it('names your share beside the bill for a split cost', () => {
  expect(describeCheck({ ...check('n', 'checkin'), charge: charge(5, 'USD', 20) })).toBe(
    'Next charge Sat, Jun 20 · $20.00 (your share $5.00)'
  );
});

it('describes what is at stake for each kind of check-in', () => {
  expect(describeCheck(check('n', 'checkin'))).toMatch(/^Next charge Sat, Jun 20 · \$15\.49$/);
  expect(describeCheck(check('a', 'renewal', { billingCycle: 'Yearly' }))).toMatch(
    /^Yearly renewal on Sat, Jun 20 · \$15\.49$/
  );
  expect(describeCheck(check('n', 'trial'))).toMatch(
    /^Free trial ends Sat, Jun 20, then \$15\.49$/
  );
});
