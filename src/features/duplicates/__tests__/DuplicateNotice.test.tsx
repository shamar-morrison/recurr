import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';

import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';
import type { Subscription } from '@/src/features/subscriptions/types';
import { DuplicateNotice } from '../DuplicateNotice';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ router: { push: (...a: unknown[]) => mockPush(...a) } }));
jest.mock('@/src/context/ThemeContext', () => {
  const { LightColors } = jest.requireActual('@/constants/colors');
  return { useTheme: () => ({ colors: LightColors }) };
});

const netflix = makeSubscription({ id: 'n', serviceName: 'Netflix', amount: 15.49 });
const draft = { amount: 9.99, currency: 'USD', billingCycle: 'Monthly' as const };
const show = (
  subs: Subscription[],
  name: string,
  extra: Partial<React.ComponentProps<typeof DuplicateNotice>> = {}
) =>
  render(
    <DuplicateNotice
      subscriptions={subs}
      name={name}
      draft={draft}
      formatDate={(d) => d.toISOString().slice(0, 10)}
      {...extra}
    />
  );

beforeEach(() => {
  jest.useFakeTimers({ now: localDate(2026, 6, 15, 10) });
  mockPush.mockClear();
});
afterEach(() => jest.useRealTimers());

it('says nothing for a new service or the subscription itself', async () => {
  await show([netflix], 'Spotify');
  expect(screen.queryByTestId('duplicateNotice')).toBeNull();
  await show([netflix], 'Netflix', { self: { id: 'n' } });
  expect(screen.queryByTestId('duplicateNotice')).toBeNull();
});

it('names the price and cycle of the subscription already tracked, and opens it', async () => {
  await show([netflix], 'netflix ');
  expect(screen.getByText('You already track Netflix · $15.49 monthly.')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('duplicateNoticeView'));
  expect(mockPush).toHaveBeenCalledWith({
    pathname: '/(tabs)/(home)/subscription-details',
    params: { id: 'n' },
  });
});

it('calls out an identical copy', async () => {
  await show([netflix], 'Netflix', { draft: { ...draft, amount: 15.49 } });
  expect(
    screen.getByText('This looks identical to Netflix, which you already track.')
  ).toBeTruthy();
});

it('counts several current subscriptions', async () => {
  await show([netflix, { ...netflix, id: 'n2' }], 'Netflix');
  expect(screen.getByText('You already track 2 Netflix subscriptions.')).toBeTruthy();
});

it('suggests resubscribing to one that ended', async () => {
  const ended = { ...netflix, startDate: localDate(2026, 1, 9), endDate: localDate(2026, 3, 9) };
  await show([ended], 'Netflix');
  expect(
    screen.getByText('You tracked Netflix until 2026-03-09. Resubscribe instead?')
  ).toBeTruthy();
});
