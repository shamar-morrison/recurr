import { Alert } from 'react-native';

import type { Subscription } from '@/src/features/subscriptions/types';

import type { DraftItem, OnboardingDraft } from '../draft';
import { type DraftImportDeps, runDraftImport } from '../runDraftImport';

const item = (serviceName: string): DraftItem => ({
  key: serviceName,
  serviceName,
  category: 'Streaming',
  amount: 10,
  billingCycle: 'Monthly',
  nextPayment: '2026-12-20',
});
const sub = (serviceName: string, over: Partial<Subscription> = {}) =>
  ({ id: serviceName, serviceName, status: 'Active', ...over }) as Subscription;

const setup = (draft: OnboardingDraft | null, over: Partial<DraftImportDeps> = {}) => {
  const deps: DraftImportDeps = {
    userId: 'u1',
    existing: [],
    isNewAccount: true,
    limit: 5,
    currency: 'USD',
    remindDaysBeforeBilling: 3,
    load: jest.fn(async () => draft),
    persist: jest.fn(async () => {}),
    clear: jest.fn(async () => {}),
    save: jest.fn(async (input) => sub(input.serviceName, { reminderDays: input.reminderDays })),
    setCurrency: jest.fn(async () => {}),
    askNotifications: jest.fn(async () => true),
    scheduleReminders: jest.fn(async () => {}),
    refresh: jest.fn(async () => {}),
    stillCurrent: () => true,
    onPending: jest.fn(),
    ...over,
  };
  return deps;
};
const saved = (deps: DraftImportDeps) =>
  (deps.save as jest.Mock).mock.calls.map(([input]) => input.serviceName);

let alert: jest.SpyInstance;
beforeEach(() => {
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});
afterEach(() => alert.mockRestore());

/** Answers the confirmation with the button whose text is `button`. */
const answer = (button: string) =>
  alert.mockImplementation((_title, _body, buttons) => {
    buttons?.find((b: { text: string }) => b.text === button)?.onPress?.();
  });

it('does nothing without a draft', async () => {
  const deps = setup(null);
  await runDraftImport(deps);
  expect(deps.save).not.toHaveBeenCalled();
  expect(deps.setCurrency).not.toHaveBeenCalled();
  expect(alert).not.toHaveBeenCalled();
});

it('fills a new account without asking, in the onboarding currency, then asks for notifications', async () => {
  const deps = setup({ currency: 'EUR', items: [item('Netflix'), item('Spotify')] });
  await runDraftImport(deps);
  expect(alert).not.toHaveBeenCalled();
  expect(deps.setCurrency).toHaveBeenCalledWith('EUR');
  expect(saved(deps)).toEqual(['Netflix', 'Spotify']);
  expect((deps.save as jest.Mock).mock.calls[0][0]).toMatchObject({
    currency: 'EUR',
    reminderDays: 3,
  });
  expect(deps.clear).toHaveBeenCalled();
  expect(deps.askNotifications).toHaveBeenCalled();
  expect(deps.scheduleReminders).toHaveBeenCalledWith([
    expect.objectContaining({ serviceName: 'Netflix' }),
    expect.objectContaining({ serviceName: 'Spotify' }),
  ]);
});

it('only sets the currency when the setup was skipped', async () => {
  const deps = setup({ currency: 'EUR', items: [] });
  await runDraftImport(deps);
  expect(deps.setCurrency).toHaveBeenCalledWith('EUR');
  expect(deps.save).not.toHaveBeenCalled();
  expect(deps.askNotifications).not.toHaveBeenCalled();
  expect(deps.clear).toHaveBeenCalled();
});

it('asks an account that has subscriptions, and leaves its currency alone', async () => {
  answer('Add');
  const deps = setup(
    { currency: 'EUR', items: [item('Netflix'), item('Spotify')] },
    { existing: [sub('netflix')] }
  );
  await runDraftImport(deps);
  expect(alert).toHaveBeenCalledWith(
    'Add your subscription from setup?',
    'Spotify will be added to the subscriptions already in your account.',
    expect.any(Array),
    { cancelable: false }
  );
  expect(saved(deps)).toEqual(['Spotify']);
  expect(deps.setCurrency).not.toHaveBeenCalled();
});

it('asks an older account with nothing in its list (all archived), and keeps its currency', async () => {
  answer('Add');
  const deps = setup({ currency: 'EUR', items: [item('Spotify')] }, { isNewAccount: false });
  await runDraftImport(deps);
  expect(alert).toHaveBeenCalledWith(
    'Add your subscription from setup?',
    expect.any(String),
    expect.any(Array),
    { cancelable: false }
  );
  expect(saved(deps)).toEqual(['Spotify']);
  expect(deps.setCurrency).not.toHaveBeenCalled();
});

it('throws the draft away when the account says no', async () => {
  answer('Don’t add');
  const deps = setup({ currency: 'USD', items: [item('Spotify')] }, { existing: [sub('Netflix')] });
  await runDraftImport(deps);
  expect(deps.save).not.toHaveBeenCalled();
  expect(deps.clear).toHaveBeenCalled();
  expect(deps.askNotifications).not.toHaveBeenCalled();
});

it('names the ones past the free limit', async () => {
  answer('Add');
  const deps = setup(
    { currency: 'USD', items: [item('A'), item('B'), item('C')] },
    { existing: [sub('X'), sub('Y'), sub('Z'), sub('W')] }
  );
  await runDraftImport(deps);
  expect(saved(deps)).toEqual(['A']);
  expect(alert).toHaveBeenLastCalledWith(
    'Some didn’t fit',
    'The free plan holds 5 subscriptions, so B, C weren’t added.'
  );
});

it('says both when some didn’t fit and others didn’t save', async () => {
  answer('Add');
  const deps = setup(
    { currency: 'USD', items: [item('A'), item('B')] },
    {
      existing: [sub('X'), sub('Y'), sub('Z'), sub('W')],
      save: jest.fn(async () => {
        throw new Error('offline');
      }),
    }
  );
  await runDraftImport(deps);
  expect(alert).toHaveBeenLastCalledWith(
    'Some didn’t fit',
    'The free plan holds 5 subscriptions, so B wasn’t added.\n\n' +
      'A couldn’t be added just now. We’ll try again the next time you open the app.'
  );
});

it('says so when some couldn’t be saved', async () => {
  const deps = setup(
    { currency: 'USD', items: [item('Netflix')] },
    {
      save: jest.fn(async () => {
        throw new Error('offline');
      }),
    }
  );
  await runDraftImport(deps);
  expect(alert).toHaveBeenCalledWith(
    'Some subscriptions weren’t added',
    'Netflix couldn’t be added just now. We’ll try again the next time you open the app.'
  );
  expect(deps.persist).toHaveBeenCalled();
  expect(deps.askNotifications).not.toHaveBeenCalled();
});

it('adds them without reminders when reminders are off, and doesn’t ask for notifications', async () => {
  const deps = setup({ currency: 'USD', items: [item('Netflix')] }, { remindDaysBeforeBilling: 0 });
  await runDraftImport(deps);
  expect((deps.save as jest.Mock).mock.calls[0][0].reminderDays).toBeNull();
  expect(deps.askNotifications).not.toHaveBeenCalled();
});

it('doesn’t schedule reminders when notifications are refused', async () => {
  const deps = setup(
    { currency: 'USD', items: [item('Netflix')] },
    { askNotifications: jest.fn(async () => false) }
  );
  await runDraftImport(deps);
  expect(deps.scheduleReminders).not.toHaveBeenCalled();
});

describe('placeholders on the home screen', () => {
  const pending = (deps: DraftImportDeps) => (deps.onPending as jest.Mock).mock.calls.flat();

  it('holds a place for each one coming into a new account, until they’re in', async () => {
    const order: string[] = [];
    const deps = setup(
      { currency: 'USD', items: [item('Netflix'), item('Spotify')] },
      {
        onPending: jest.fn((n) => order.push(`pending ${n}`)),
        refresh: jest.fn(async () => {
          order.push('refresh');
        }),
      }
    );
    await runDraftImport(deps);
    expect(order.slice(0, 3)).toEqual(['pending 2', 'refresh', 'pending 0']);
  });

  it('holds none while asking an account that has subscriptions', async () => {
    answer('Add');
    const deps = setup(
      { currency: 'USD', items: [item('Spotify')] },
      { existing: [sub('Netflix')] }
    );
    await runDraftImport(deps);
    expect(pending(deps)).toEqual([0, 1, 0]);
  });

  it('holds none when the account says no, or there’s no draft', async () => {
    answer('Don’t add');
    const declined = setup(
      { currency: 'USD', items: [item('Spotify')] },
      { existing: [sub('Netflix')] }
    );
    await runDraftImport(declined);
    expect(pending(declined)).toEqual([0]);
    const none = setup(null);
    await runDraftImport(none);
    expect(pending(none)).toEqual([0]);
  });
});
