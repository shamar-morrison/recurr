import { act, renderHook } from '@testing-library/react-native';

import { useSubscriptionForm } from '@/src/features/subscriptions/hooks/useSubscriptionForm';
import type { Subscription } from '@/src/features/subscriptions/types';
import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';

let mockExisting: Subscription | null = null;
jest.mock('@/src/features/auth/AuthProvider', () => ({
  useAuth: () => ({ settings: { currency: 'USD', dateFormat: 'MMM d, yyyy' }, user: { uid: 'u' } }),
}));
jest.mock('@/src/features/subscriptions/subscriptionsHooks', () => ({
  useSubscriptionQuery: () => ({ data: mockExisting, isLoading: false }),
  useUpsertSubscriptionMutation: () => ({ mutateAsync: jest.fn() }),
  useDeleteSubscriptionMutation: () => ({ mutateAsync: jest.fn() }),
}));

const d = (y: number, m: number, day: number) => new Date(localDate(y, m, day));

async function setup(existing: Subscription | null) {
  mockExisting = existing;
  return renderHook(() => useSubscriptionForm({ editingId: existing?.id }));
}

beforeEach(() => jest.useFakeTimers({ now: localDate(2026, 3, 15, 10) }));
afterEach(() => {
  jest.useRealTimers();
  mockExisting = null;
});

const netflix = (overrides: Partial<Subscription> = {}) =>
  makeSubscription({ id: 'n', amount: 15.49, startDate: localDate(2025, 1, 10), ...overrides });

describe('useSubscriptionForm: price changes', () => {
  it('reports no price change for an untouched subscription', async () => {
    const { result } = await setup(netflix());
    expect(result.current.priceChanged).toBe(false);
  });

  it('detects a new amount and asks, offering the next charge and back-dating', async () => {
    const { result } = await setup(netflix());
    await act(async () => result.current.handleAmountChange('17.99'));
    expect(result.current.priceChanged).toBe(true);
    expect(result.current.priceChangeOptions).toMatchObject({
      shouldAsk: true,
      nextCharge: d(2026, 4, 10),
      earliestEffective: d(2025, 1, 11),
    });
    // The schedule used for the change keeps the OLD price as "current".
    expect(result.current.priceChangeSchedule).toMatchObject({ amount: 15.49, currency: 'USD' });
  });

  it('treats a currency change as a price change', async () => {
    const { result } = await setup(netflix());
    await act(async () => result.current.setCurrency('GBP'));
    expect(result.current.priceChanged).toBe(true);
  });

  it('does not ask for a subscription with no past payments yet (future start)', async () => {
    const { result } = await setup(netflix({ startDate: localDate(2026, 4, 1) }));
    await act(async () => result.current.handleAmountChange('17.99'));
    expect(result.current.priceChangeOptions?.shouldAsk).toBe(false);
  });

  it('does not ask while the edited subscription is still in a free trial', async () => {
    const { result } = await setup(netflix());
    await act(async () => {
      result.current.setIsTrial(true); // trial from today -> first charge in the future
      result.current.handleAmountChange('17.99');
    });
    expect(result.current.priceChangeOptions?.shouldAsk).toBe(false);
  });

  it('never asks for new subscriptions', async () => {
    const { result } = await setup(null);
    await act(async () => result.current.handleAmountChange('17.99'));
    expect(result.current.priceChanged).toBe(false);
    expect(result.current.priceChangeOptions).toBeNull();
  });
});

describe('useSubscriptionForm: end date minimum (month-end)', () => {
  it('accepts an end date on the clamped second charge (Jan 31 -> Feb 28)', async () => {
    const { result } = await setup(null);
    await act(async () => {
      result.current.setStartDate(d(2026, 1, 31));
      result.current.setEndDate(d(2026, 2, 28));
    });
    expect(result.current.dateError).toBeNull();
    await act(async () => result.current.setEndDate(d(2026, 2, 27)));
    expect(result.current.dateError).toBe('End date must be at least one month after start date.');
  });

  it('applies the same clamping to quarterly and yearly cycles', async () => {
    const { result } = await setup(null);
    await act(async () => {
      result.current.setBillingCycle('Quarterly');
      result.current.setStartDate(d(2025, 11, 30));
      result.current.setEndDate(d(2026, 2, 28));
    });
    expect(result.current.dateError).toBeNull();
    await act(async () => {
      result.current.setBillingCycle('Yearly');
      result.current.setStartDate(d(2024, 2, 29));
      result.current.setEndDate(d(2025, 2, 28));
    });
    expect(result.current.dateError).toBeNull();
  });
});

describe('useSubscriptionForm: typed amounts', () => {
  it('reads a decimal comma instead of dropping it', async () => {
    const { result } = await setup(null);
    await act(async () => result.current.handleAmountChange('9,99'));
    expect(result.current.amount).toBe(9.99);
    await act(async () => result.current.handleAmountChange('1,234.50'));
    expect(result.current.amount).toBe(1234.5);
  });

  it('counts what isn’t an amount as none', async () => {
    const { result } = await setup(null);
    await act(async () => result.current.handleAmountChange('9,9,9'));
    expect(result.current.amount).toBe(0);
  });
});
