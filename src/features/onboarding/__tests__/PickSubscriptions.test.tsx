import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import * as Localization from 'expo-localization';
import React from 'react';

import { DRAFT_KEY, type DraftItem, type OnboardingDraft } from '../draft';
import { PickSubscriptions } from '../PickSubscriptions';

jest.mock('@/src/context/ThemeContext', () => {
  const { LightColors } = jest.requireActual('@/constants/colors');
  return { useTheme: () => ({ colors: LightColors, isDark: false }) };
});
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual('react-native');
  return { SafeAreaView: View };
});
jest.mock('@/src/components/ServiceLogo', () => ({ ServiceLogo: () => null }));
// The date picker stands in as a button that picks January 15, 2030.
jest.mock('@react-native-community/datetimepicker', () => {
  const { Pressable } = jest.requireActual('react-native');
  return function MockDatePicker({ onChange }: { onChange: (e: object, d: Date) => void }) {
    return (
      <Pressable
        testID="datePicker"
        onPress={() => onChange({ type: 'set' }, new Date(2030, 0, 15))}
      />
    );
  };
});
// The currency list stands in as a button that picks euros.
jest.mock('@/src/components/CurrencySelectorModal', () => {
  const { Pressable } = jest.requireActual('react-native');
  return {
    CurrencySelectorModal: ({
      visible,
      onSelect,
    }: {
      visible: boolean;
      onSelect: (c: string) => void;
    }) => (visible ? <Pressable testID="pickEuro" onPress={() => onSelect('EUR')} /> : null),
  };
});

const JAN_15 = 'Jan.\u00A015,\u00A02030';

const item = (serviceName: string, over: Partial<DraftItem> = {}): DraftItem => ({
  key: serviceName.toLowerCase(),
  serviceName,
  category: 'Other',
  amount: 10,
  billingCycle: 'Monthly',
  nextPayment: '2030-01-15',
  ...over,
});
const stored = async (): Promise<OnboardingDraft> =>
  JSON.parse((await AsyncStorage.getItem(DRAFT_KEY)) ?? 'null');

const open = async (draft?: OnboardingDraft) => {
  if (draft) await AsyncStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  const onContinue = jest.fn();
  const onBack = jest.fn();
  await render(<PickSubscriptions onContinue={onContinue} onBack={onBack} />);
  await waitFor(() => expect(screen.getByTestId('onboardingContinue')).toBeEnabled());
  return { onContinue, onBack };
};
const pickDate = async () => {
  await fireEvent.press(screen.getByTestId('draftItemNext'));
  await fireEvent.press(screen.getByTestId('datePicker'));
};

beforeEach(async () => {
  await AsyncStorage.clear();
  (Localization.getLocales as jest.Mock).mockReturnValue([
    { languageTag: 'en-US', currencyCode: 'USD' },
  ]);
});

it('can be skipped, keeping the phone’s currency for later', async () => {
  (Localization.getLocales as jest.Mock).mockReturnValue([
    { languageTag: 'es-MX', currencyCode: 'MXN' },
  ]);
  const { onContinue } = await open();
  expect(screen.getByText('What do you pay for?')).toBeTruthy();
  expect(screen.getByTestId('onboardingCurrency')).toHaveTextContent(/^Prices in\s*MXN/);
  expect(screen.getByTestId('onboardingContinue')).toHaveTextContent('Skip for now');
  await fireEvent.press(screen.getByTestId('onboardingContinue'));
  expect(onContinue).toHaveBeenCalled();
  expect(await stored()).toEqual({ currency: 'MXN', items: [] });
});

it('goes on once however often Continue is tapped, and can try again if saving fails', async () => {
  const { onContinue } = await open();
  // Already a mock: count from here, and leave its storage working afterwards.
  const setItem = AsyncStorage.setItem as jest.Mock;
  setItem.mockClear();
  let finishSave = () => {};
  setItem.mockImplementationOnce(() => new Promise<void>((r) => (finishSave = r)));
  await fireEvent.press(screen.getByTestId('onboardingContinue'));
  await fireEvent.press(screen.getByTestId('onboardingContinue'));
  expect(setItem).toHaveBeenCalledTimes(1);
  await act(async () => finishSave());
  expect(onContinue).toHaveBeenCalledTimes(1);

  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  setItem.mockRejectedValueOnce(new Error('disk full'));
  await fireEvent.press(screen.getByTestId('onboardingContinue'));
  expect(alert).toHaveBeenCalledTimes(1);
  expect(onContinue).toHaveBeenCalledTimes(1);
  await fireEvent.press(screen.getByTestId('onboardingContinue'));
  expect(onContinue).toHaveBeenCalledTimes(2);
  alert.mockRestore();
  warn.mockRestore();
});

it('adds a popular service with its usual price, once a next payment is picked', async () => {
  await open();
  await fireEvent.press(screen.getByTestId('onboardingTile_netflix'));
  expect(screen.getByTestId('draftItemPrice').props.value).toBe('15.49');
  // Save without a date says what's missing, and saves nothing.
  await fireEvent.press(screen.getByTestId('draftItemSave'));
  expect(screen.getByTestId('draftItemToast')).toHaveTextContent(
    'Pick the next payment date first'
  );
  expect(screen.queryByTestId('onboardingItem_netflix')).toBeNull();
  await pickDate();
  await fireEvent.press(screen.getByTestId('draftItemSave'));

  expect(screen.getByText('Your subscriptions · 1 of 5')).toBeTruthy();
  expect(screen.getByTestId('onboardingItem_netflix')).toHaveTextContent(
    `Netflix$15.49 · MonthlyNext payment ${JAN_15}`
  );
  expect(screen.getByTestId('onboardingTotal')).toHaveTextContent('About $15.49 a month');
  expect(screen.getByTestId('onboardingTile_netflix')).toBeChecked();
  expect(screen.getByTestId('onboardingContinue')).toHaveTextContent('Continue');
  expect((await stored()).items).toEqual([
    {
      key: 'netflix',
      serviceName: 'Netflix',
      category: 'Streaming',
      amount: 15.49,
      billingCycle: 'Monthly',
      nextPayment: '2030-01-15',
    },
  ]);
});

it('adds a name that isn’t in the list, with no price guessed', async () => {
  await open();
  await fireEvent.changeText(screen.getByTestId('onboardingSearch'), 'Pottery Club');
  await fireEvent.press(screen.getByTestId('onboardingAddCustom'));
  expect(screen.getByTestId('draftItemPrice').props.value).toBe('');
  await fireEvent.changeText(screen.getByTestId('draftItemPrice'), '9,99');
  await pickDate();
  await fireEvent.press(screen.getByTestId('draftItemSave'));
  expect((await stored()).items[0]).toMatchObject({
    serviceName: 'Pottery Club',
    category: 'Other',
    amount: 9.99,
  });
  // The search is cleared for the next one.
  expect(screen.getByTestId('onboardingSearch').props.value).toBe('');
});

it('finds services by name, and offers no custom entry for an exact match', async () => {
  await open();
  await fireEvent.changeText(screen.getByTestId('onboardingSearch'), 'spotify');
  expect(screen.getByTestId('onboardingResult_spotify')).toBeTruthy();
  expect(screen.queryByTestId('onboardingAddCustom')).toBeNull();
});

it('guesses no price in another currency', async () => {
  await open();
  await fireEvent.press(screen.getByTestId('onboardingCurrency'));
  await fireEvent.press(screen.getByTestId('pickEuro'));
  expect((await stored()).currency).toBe('EUR');
  await fireEvent.press(screen.getByTestId('onboardingTile_netflix'));
  expect(screen.getByTestId('draftItemPrice').props.value).toBe('');
});

it('changes and removes an entry', async () => {
  await open({ currency: 'USD', items: [item('Gym', { amount: 30 }), item('Pottery')] });
  await fireEvent.press(screen.getByTestId('onboardingItem_gym'));
  expect(screen.getByTestId('draftItemPrice').props.value).toBe('30');
  await fireEvent.changeText(screen.getByTestId('draftItemPrice'), '35');
  await fireEvent.press(screen.getByTestId('draftItemSave'));
  expect((await stored()).items.map((i) => [i.serviceName, i.amount])).toEqual([
    ['Gym', 35],
    ['Pottery', 10],
  ]);

  await fireEvent.press(screen.getByTestId('onboardingItem_pottery'));
  await fireEvent.press(screen.getByTestId('draftItemRemove'));
  expect(screen.queryByTestId('onboardingItem_pottery')).toBeNull();
  expect((await stored()).items.map((i) => i.serviceName)).toEqual(['Gym']);
});

it('stops at five', async () => {
  await open({
    currency: 'USD',
    items: ['A', 'B', 'C', 'D', 'E'].map((n) => item(n)),
  });
  expect(screen.getByText('Your subscriptions · 5 of 5')).toBeTruthy();
  expect(screen.getByTestId('onboardingFull')).toBeTruthy();
  expect(screen.getByTestId('onboardingTile_netflix')).toBeDisabled();
  await fireEvent.changeText(screen.getByTestId('onboardingSearch'), 'Zumba');
  expect(screen.getByTestId('onboardingAddCustom')).toBeDisabled();
});

it('goes back', async () => {
  const { onBack } = await open();
  await fireEvent.press(screen.getByTestId('onboardingBack'));
  expect(onBack).toHaveBeenCalled();
});

it('says which fields are missing when Save is tapped too early', async () => {
  await open();
  await fireEvent.changeText(screen.getByTestId('onboardingSearch'), 'Pottery Club');
  await fireEvent.press(screen.getByTestId('onboardingAddCustom'));
  const save = screen.getByTestId('draftItemSave');
  expect(save.props.accessibilityHint).toBe('Enter a price and pick the next payment date first');
  await fireEvent.press(save);
  expect(screen.getByTestId('draftItemToast')).toHaveTextContent(
    'Enter a price and pick the next payment date first'
  );
  await pickDate();
  await fireEvent.press(screen.getByTestId('draftItemSave'));
  expect(screen.getByTestId('draftItemToast')).toHaveTextContent('Enter a price first');
  // Nothing was added (nothing even written yet).
  expect((await stored())?.items ?? []).toEqual([]);
});

it('offers no entry for a name of only punctuation', async () => {
  await open();
  await fireEvent.changeText(screen.getByTestId('onboardingSearch'), '???');
  expect(screen.queryByTestId('onboardingAddCustom')).toBeNull();
});
