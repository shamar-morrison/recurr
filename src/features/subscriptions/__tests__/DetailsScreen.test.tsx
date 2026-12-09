import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { router } from 'expo-router';
import React from 'react';

import SubscriptionDetailsScreen from '@/app/(tabs)/(home,calendar,insights)/subscription-details';
import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';
import type { Subscription } from '../types';

// The header's right side is drawn, so its buttons can be pressed.
jest.mock('expo-router', () => ({
  Stack: {
    Screen: ({ options }: { options?: { headerRight?: () => React.ReactNode } }) =>
      options?.headerRight?.() ?? null,
  },
  router: { push: jest.fn(), back: jest.fn() },
  useLocalSearchParams: () => ({ id: 's1' }),
  useFocusEffect: jest.fn(),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/src/context/ThemeContext', () => {
  const { LightColors } = jest.requireActual('@/constants/colors');
  return { useTheme: () => ({ colors: LightColors, isDark: false }) };
});
jest.mock('@/src/features/auth/AuthProvider', () => ({
  useAuth: () => ({ settings: { dateFormat: 'system' } }),
}));
jest.mock('@/src/components/ServiceLogo', () => ({ ServiceLogo: () => null }));
jest.mock('@/src/features/attachments/components/AttachmentsPanel', () => ({
  AttachmentsPanel: () => null,
}));
jest.mock('@/src/features/services/useCustomServices', () => ({
  useCustomServices: () => ({ customServices: [] }),
}));
jest.mock('@/src/features/stillUsing/useStillUsing', () => ({
  useStillUsingAnswer: () => undefined,
}));
let mockSub: Subscription;
jest.mock('@/src/features/subscriptions/subscriptionsHooks', () => ({
  useSubscriptionQuery: () => ({ data: mockSub, isLoading: false, isError: false }),
  useDeleteSubscriptionMutation: () => ({ isPending: false, mutateAsync: jest.fn() }),
  useUpsertSubscriptionMutation: () => ({ isPending: false, mutateAsync: jest.fn() }),
}));

// Sunday, December 6, 2026.
beforeEach(() => jest.useFakeTimers({ now: localDate(2026, 12, 6, 10) }));
afterEach(() => jest.useRealTimers());

const google = (o: Partial<Subscription> = {}) =>
  makeSubscription({
    id: 's1',
    serviceName: 'Google One',
    amount: 2.99,
    startDate: localDate(2026, 1, 11),
    billingDay: 11,
    ...o,
  });

/** Opens the screen and lets the sections under the price card arrive (they wait a tick). */
const show = async () => {
  await render(<SubscriptionDetailsScreen />);
  await act(async () => jest.advanceTimersByTime(0));
};

it('shows the price card at once and the rest a tick later', async () => {
  mockSub = google();
  await render(<SubscriptionDetailsScreen />);
  expect(screen.getByTestId('subscriptionDetailsPrice')).toBeTruthy();
  expect(screen.getByTestId('detailsLoading')).toBeTruthy();
  expect(screen.queryByTestId('detailsTileSpent')).toBeNull();
  await act(async () => jest.advanceTimersByTime(0));
  expect(screen.queryByTestId('detailsLoading')).toBeNull();
  expect(screen.getByTestId('detailsTileSpent')).toBeTruthy();
});

it('leads with the price, the cycle and the next payment', async () => {
  mockSub = google();
  await show();
  expect(screen.getByTestId('subscriptionDetailsPrice')).toHaveTextContent('$2.99');
  expect(screen.getByText('Monthly')).toBeTruthy();
  expect(screen.getByTestId('subscriptionDetailsNext')).toHaveTextContent(
    /^Next payment .*Dec.* 11.* · in 5 days$/
  );
});

it('shows figures as tiles, the label never beside its value', async () => {
  mockSub = google();
  await show();
  const tile = screen.getByTestId('detailsTileSubscribed');
  expect(tile.props.accessibilityLabel).toBe('Subscribed: 10 months');
  expect(within(tile).getByText('10 months')).toBeTruthy();
  expect(screen.getByTestId('detailsTilePayments').props.accessibilityLabel).toBe('Payments: 11');
  expect(screen.queryByTestId('detailsTileSaved')).toBeNull();
  fireEvent.press(screen.getByTestId('detailsPaymentHistory'));
  expect(router.push).toHaveBeenCalledWith(
    expect.objectContaining({ pathname: '/payment-history' })
  );
});

it('shows your share of a split cost in the hero and the details', async () => {
  mockSub = google({ amount: 8, split: { people: 4, myPercent: null } });
  await show();
  expect(screen.getByTestId('subscriptionDetailsPrice')).toHaveTextContent('$2.00');
  expect(screen.getByText('Your share of $8.00 · split 4 ways')).toBeTruthy();
  expect(screen.getByLabelText('Shared by 4: $2.00 (25%)')).toBeTruthy();
});

it('offers Undo while a cancelled subscription still has access', async () => {
  // Cancelling ends access the day before the next charge.
  mockSub = google({ cancelledAt: localDate(2026, 12, 1), endDate: localDate(2026, 12, 10) });
  await show();
  expect(screen.getByTestId('subscriptionDetailsCancelBanner')).toBeTruthy();
  expect(screen.getByTestId('detailsUndoCancel')).toBeTruthy();
  expect(screen.queryByTestId('detailsCancel')).toBeNull();
  expect(screen.queryByTestId('subscriptionDetailsNext')).toBeNull();
});

it('offers Resubscribe once it has ended, and counts what cancelling saved', async () => {
  mockSub = google({ cancelledAt: localDate(2026, 9, 1), endDate: localDate(2026, 9, 10) });
  await show();
  expect(screen.getByTestId('detailsResubscribe')).toBeTruthy();
  // Sep 11, Oct 11 and Nov 11 would have been charged.
  expect(screen.getByTestId('detailsTileSaved').props.accessibilityLabel).toBe(
    'Saved since cancelling: $8.97'
  );
});

it('names the first charge during a free trial', async () => {
  mockSub = google({
    trialStartedAt: localDate(2026, 12, 1),
    trialEndsAt: localDate(2026, 12, 15),
    startDate: localDate(2026, 12, 15),
    billingDay: 15,
  });
  await show();
  expect(screen.getByTestId('subscriptionDetailsTrialBanner')).toBeTruthy();
  expect(screen.getByTestId('subscriptionDetailsNext')).toHaveTextContent(
    /^First charge .* · in 9 days$/
  );
  expect(screen.getByTestId('detailsCancel')).toHaveTextContent(/trial/i);
});

it('puts Edit and Delete in the header, and the cancel action under the price', async () => {
  mockSub = google();
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await show();
  await fireEvent.press(screen.getByLabelText('Edit Subscription'));
  expect(router.push).toHaveBeenCalledWith(
    expect.objectContaining({ pathname: '/subscription-editor' })
  );
  await fireEvent.press(screen.getByLabelText('Delete Subscription'));
  expect(alert).toHaveBeenCalledWith('Delete subscription?', expect.any(String), expect.any(Array));
  expect(
    within(screen.getByTestId('subscriptionDetailsHero')).getByTestId('detailsCancel')
  ).toBeTruthy();
});

it('points to the cancel button at the top, by the name it shows', async () => {
  mockSub = google();
  await show();
  expect(
    screen.getByText('After cancelling, tap “I cancelled this subscription” at the top.')
  ).toBeTruthy();

  mockSub = google({
    trialStartedAt: localDate(2026, 12, 1),
    trialEndsAt: localDate(2026, 12, 15),
    startDate: localDate(2026, 12, 15),
    billingDay: 15,
  });
  await show();
  expect(
    screen.getByText('After cancelling, tap “I cancelled this trial” at the top.')
  ).toBeTruthy();
});
