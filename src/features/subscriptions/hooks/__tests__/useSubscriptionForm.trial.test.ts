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

const NOW = localDate(2026, 3, 15, 10);
const d = (y: number, m: number, day: number) => new Date(localDate(y, m, day));

async function setup(existing: Subscription | null = null) {
  mockExisting = existing;
  const hook = await renderHook(() =>
    useSubscriptionForm({ editingId: existing ? existing.id : undefined })
  );
  return hook;
}

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
});
afterEach(() => {
  jest.useRealTimers();
  mockExisting = null;
});

describe('useSubscriptionForm — free trial (new subscription)', () => {
  it('keeps a pinned start untouched in a notes-only save but recognizes an explicit change', async () => {
    const startDate = localDate(2024, 3, 30, 17);
    const { result } = await setup(makeSubscription({ startDate, billingStartDay: '2024-03-31' }));
    expect(result.current.startDate).toEqual(d(2024, 3, 31));
    await act(() => result.current.setNotes('updated'));
    expect(result.current.startToSave).toBe(startDate);
    expect(result.current.billingPin).toBe('2024-03-31');
    await act(() => result.current.setStartDate(d(2024, 4, 15)));
    expect(result.current.startToSave).toBe(+d(2024, 4, 15));
    expect(result.current.billingPin).toBeUndefined();
  });
  it('starts with the trial off', async () => {
    const { result } = await setup();
    expect(result.current.isTrial).toBe(false);
    expect(result.current.effectiveStartDate).toEqual(d(2026, 3, 15));
  });

  it('turning the trial on defaults a 7-day trial from today and a 2-day reminder', async () => {
    const { result } = await setup();
    await act(async () => result.current.setIsTrial(true));
    expect(result.current.isTrial).toBe(true);
    expect(result.current.trialStartDate).toEqual(d(2026, 3, 15));
    expect(result.current.trialEndDate).toEqual(d(2026, 3, 22));
    expect(result.current.effectiveStartDate).toEqual(d(2026, 3, 22));
    expect(result.current.billingDay).toBe(22);
    expect(result.current.reminderDays).toBe(2);
    expect(result.current.trialReminderDefaulted).toBe(true);
  });

  it('does not override a reminder the user already chose', async () => {
    const { result } = await setup();
    await act(async () => result.current.setReminderDays(7));
    await act(async () => result.current.setIsTrial(true));
    expect(result.current.reminderDays).toBe(7);
    expect(result.current.trialReminderDefaulted).toBe(false);
  });

  it('turning the trial off undoes only our own default reminder', async () => {
    const { result } = await setup();
    await act(async () => result.current.setIsTrial(true));
    await act(async () => result.current.setIsTrial(false));
    expect(result.current.reminderDays).toBeNull();

    await act(async () => result.current.setIsTrial(true));
    await act(async () => result.current.setReminderDays(3)); // user picks explicitly
    await act(async () => result.current.setIsTrial(false));
    expect(result.current.reminderDays).toBe(3);
  });

  it('presets recompute the end; moving the start keeps the preset length', async () => {
    const { result } = await setup();
    await act(async () => result.current.setIsTrial(true));
    await act(async () => result.current.selectTrialPreset({ months: 1 }));
    expect(result.current.trialEndDate).toEqual(d(2026, 4, 15));
    expect(result.current.isTrialPresetSelected({ months: 1 })).toBe(true);

    await act(async () => result.current.setTrialStartDate(d(2026, 1, 31)));
    expect(result.current.trialEndDate).toEqual(d(2026, 2, 28));
  });

  it('a custom end date clears the preset and survives start changes', async () => {
    const { result } = await setup();
    await act(async () => result.current.setIsTrial(true));
    await act(async () => result.current.setTrialEndDate(d(2026, 4, 2)));
    expect(result.current.isTrialPresetSelected({ days: 7 })).toBe(false);
    await act(async () => result.current.setTrialStartDate(d(2026, 3, 1)));
    expect(result.current.trialEndDate).toEqual(d(2026, 4, 2));
  });

  it('rejects a trial that ends on or before its start', async () => {
    const { result } = await setup();
    await act(async () => {
      result.current.setServiceName('Netflix');
      result.current.handleAmountChange('10');
      result.current.setIsTrial(true);
    });
    await act(async () => result.current.setTrialEndDate(d(2026, 3, 15)));
    expect(result.current.validate()).toBe('The trial must end after it starts.');
  });

  it('allows a trial end in the past and flags it as ended', async () => {
    const { result } = await setup();
    await act(async () => {
      result.current.setServiceName('Netflix');
      result.current.handleAmountChange('10');
      result.current.setIsTrial(true);
    });
    await act(async () => result.current.setTrialStartDate(d(2026, 2, 1)));
    await act(async () => result.current.setTrialEndDate(d(2026, 2, 15)));
    expect(result.current.validate()).toBeNull();
    expect(result.current.trialHasEnded).toBe(true);
  });

  it('measures the end-date minimum from the first charge', async () => {
    const { result } = await setup();
    await act(async () => {
      result.current.setServiceName('Netflix');
      result.current.handleAmountChange('10');
      result.current.setIsTrial(true); // first charge Mar 22
    });
    await act(async () => result.current.setEndDate(d(2026, 4, 1)));
    expect(result.current.dateError).toBe(
      'End date must be at least one month after the first charge.'
    );
  });

  it('is never a trial for one-time payments', async () => {
    const { result } = await setup();
    await act(async () => result.current.setIsTrial(true));
    await act(async () => result.current.setBillingCycle('One-Time'));
    expect(result.current.isTrial).toBe(false);
    expect(result.current.effectiveStartDate).toEqual(d(2026, 3, 15));
  });
});

describe('useSubscriptionForm — editing an existing trial', () => {
  const existing = makeSubscription({
    id: 'sub-9',
    trialStartedAt: localDate(2026, 3, 10),
    trialEndsAt: localDate(2026, 4, 10),
    startDate: localDate(2026, 4, 10),
    billingDay: 10,
    reminderDays: 2,
  });

  it('loads trial state and recognises the preset', async () => {
    const { result } = await setup(existing);
    expect(result.current.isTrial).toBe(true);
    expect(result.current.trialStartDate).toEqual(d(2026, 3, 10));
    expect(result.current.trialEndDate).toEqual(d(2026, 4, 10));
    expect(result.current.isTrialPresetSelected({ months: 1 })).toBe(true);
    expect(result.current.hasChanges).toBe(false);
  });

  it('detects changes to the trial end', async () => {
    const { result } = await setup(existing);
    await act(async () => result.current.setTrialEndDate(d(2026, 4, 12)));
    expect(result.current.hasChanges).toBe(true);
  });

  it('detects turning the trial off', async () => {
    const { result } = await setup(existing);
    await act(async () => result.current.setIsTrial(false));
    expect(result.current.hasChanges).toBe(true);
    // Start date stays on the former trial end (the real first charge).
    expect(result.current.effectiveStartDate).toEqual(d(2026, 4, 10));
  });

  it('blocks Pause for a loaded active trial', async () => {
    const { result } = await setup(existing);
    expect(result.current.trialBlocksPause).toBe(true);
  });

  it('blocks (Save &) Pause when the pending form turns a trial on', async () => {
    const { result } = await setup(makeSubscription({ id: 'plain' }));
    expect(result.current.trialBlocksPause).toBe(false);
    await act(async () => result.current.setIsTrial(true));
    expect(result.current.trialBlocksPause).toBe(true);
  });

  it('allows Pause when the pending form turns the trial off or it has ended', async () => {
    const { result } = await setup(existing);
    await act(async () => result.current.setIsTrial(false));
    expect(result.current.trialBlocksPause).toBe(false);

    await act(async () => result.current.setIsTrial(true));
    await act(async () => result.current.setTrialStartDate(d(2026, 2, 1)));
    await act(async () => result.current.setTrialEndDate(d(2026, 2, 15)));
    expect(result.current.trialBlocksPause).toBe(false);
  });

  it('stops blocking Pause once the trial-end day passes while the editor stays open', async () => {
    const endingToday = makeSubscription({
      id: 'ends-today',
      trialStartedAt: localDate(2026, 3, 1),
      trialEndsAt: localDate(2026, 3, 15),
      startDate: localDate(2026, 3, 15),
    });
    const { result } = await setup(endingToday);
    expect(result.current.trialBlocksPause).toBe(true);
    await act(async () => {
      jest.advanceTimersByTime(14 * 60 * 60 * 1000 + 1000); // 10:00 -> just past midnight
    });
    expect(result.current.trialBlocksPause).toBe(false);
    expect(result.current.trialHasEnded).toBe(true);
  });

  it('existing non-trial subscriptions load with the trial off and no changes', async () => {
    const { result } = await setup(makeSubscription({ id: 'plain' }));
    expect(result.current.isTrial).toBe(false);
    expect(result.current.hasChanges).toBe(false);
  });
});
