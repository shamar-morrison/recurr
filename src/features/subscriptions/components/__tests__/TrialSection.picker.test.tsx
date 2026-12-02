import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';

import { TrialSection } from '@/src/features/subscriptions/components/TrialSection';

// The Android date picker re-opens its native dialog whenever `onChange`
// changes identity (it is an effect dependency), so handlers must be stable
// across re-renders or a second dialog is opened on top of the first.
const pickerProps: { onChange: unknown }[] = [];
jest.mock('@react-native-community/datetimepicker', () => {
  return function MockDateTimePicker(props: { onChange: unknown }) {
    pickerProps.push(props);
    return null;
  };
});
jest.mock('@/src/context/ThemeContext', () => {
  const { LightColors } = jest.requireActual('@/constants/colors');
  return { useTheme: () => ({ colors: LightColors }) };
});

function element(overrides: Partial<React.ComponentProps<typeof TrialSection>> = {}) {
  return (
    <TrialSection
      isTrial
      onToggle={() => {}}
      trialStartDate={new Date(2026, 11, 2)}
      onTrialStartChange={() => {}}
      trialEndDate={new Date(2026, 11, 9)}
      onTrialEndChange={() => {}}
      onSelectPreset={() => {}}
      isPresetSelected={() => false}
      formatDate={(d) => d.toDateString()}
      amountLabel="$10.00"
      trialHasEnded={false}
      reminderDefaulted={false}
      {...overrides}
    />
  );
}

beforeEach(() => {
  pickerProps.length = 0;
});

it('passes a stable onChange to the date picker across re-renders', async () => {
  const { rerender } = await render(element());
  await fireEvent.press(screen.getByTestId('subscriptionEditorTrialEnd'));
  await rerender(element({ amountLabel: '$11.00' }));
  await rerender(element({ amountLabel: '$12.00' }));

  expect(pickerProps.length).toBeGreaterThanOrEqual(3);
  const handlers = new Set(pickerProps.map((p) => p.onChange));
  expect(handlers.size).toBe(1);
});
