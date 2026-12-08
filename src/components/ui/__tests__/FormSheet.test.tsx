import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { Text } from 'react-native';

import { FormSheet } from '../FormSheet';

jest.mock('@/src/context/ThemeContext', () => {
  const { LightColors } = jest.requireActual('@/constants/colors');
  return { useTheme: () => ({ colors: LightColors, isDark: false }) };
});
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual('react-native');
  return { SafeAreaView: View };
});

const sheet = (visible: boolean, onSave = jest.fn()) => (
  <FormSheet
    visible={visible}
    title="New"
    canSave={false}
    saving={false}
    onSave={onSave}
    onClose={jest.fn()}
    blockedReason="Pick a date first"
    testIDPrefix="sheet"
  >
    <Text>Fields</Text>
  </FormSheet>
);

it('says what’s missing when Save is tapped too early, and saves nothing', async () => {
  const onSave = jest.fn();
  await render(sheet(true, onSave));
  await fireEvent.press(screen.getByTestId('sheetSave'));
  expect(screen.getByTestId('sheetToast')).toHaveTextContent('Pick a date first');
  expect(onSave).not.toHaveBeenCalled();
});

it('doesn’t bring a cut-short message back on the next opening', async () => {
  await render(sheet(true));
  await fireEvent.press(screen.getByTestId('sheetSave'));
  expect(screen.getByTestId('sheetToast')).toBeTruthy();
  // Closed before the message went away by itself, then opened again.
  await act(async () => screen.rerender(sheet(false)));
  await act(async () => screen.rerender(sheet(true)));
  expect(screen.queryByTestId('sheetToast')).toBeNull();
});
