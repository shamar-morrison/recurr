import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';

import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';
import type { ScheduledCharge } from '@/src/features/subscriptions/subscriptionsUtils';
import { describeCheck, StillUsingCard } from '../StillUsingCard';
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

it('asks about the first one, counts the rest, and passes each answer on', async () => {
  const onKeep = jest.fn();
  const onNotAnymore = jest.fn();
  const onLater = jest.fn();
  await render(
    <StillUsingCard
      checks={[check('n', 'checkin'), check('a', 'renewal')]}
      onKeep={onKeep}
      onNotAnymore={onNotAnymore}
      onLater={onLater}
    />
  );
  expect(screen.getByText('Still using Netflix?')).toBeTruthy();
  expect(screen.getByTestId('stillUsingCount')).toHaveTextContent('1 of 2');
  await fireEvent.press(screen.getByTestId('stillUsingKeep'));
  await fireEvent.press(screen.getByTestId('stillUsingNo'));
  await fireEvent.press(screen.getByTestId('stillUsingLater'));
  expect(onKeep).toHaveBeenCalledWith('n');
  expect(onNotAnymore).toHaveBeenCalledWith('n');
  expect(onLater).toHaveBeenCalledWith('n');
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
