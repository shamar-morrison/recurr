import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { Platform } from 'react-native';

import { OptionalDateInputField } from '../DateInputField';

jest.mock('@/src/context/ThemeContext', () => {
  const { LightColors } = jest.requireActual('@/constants/colors');
  return { useTheme: () => ({ colors: LightColors, isDark: false }) };
});
jest.mock('@react-native-community/datetimepicker', () => () => null);

const DAY = new Date(2030, 0, 15);
const field = (onChange: jest.Mock, fillOnOpen = true) => (
  <OptionalDateInputField
    value={null}
    onChange={onChange}
    minimumDate={DAY}
    fillOnOpen={fillOnOpen}
    formatDate={(d) => d.toDateString()}
    testID="field"
  />
);

it('on iOS, picks the date the picker opens on, so the date shown is the date kept', async () => {
  const os = jest.replaceProperty(Platform, 'OS', 'ios');
  const onChange = jest.fn();
  await render(field(onChange));
  await fireEvent.press(screen.getByTestId('field'));
  expect(onChange).toHaveBeenCalledWith(DAY);
  os.restore();
});

it('on Android, waits for the dialog’s OK', async () => {
  const os = jest.replaceProperty(Platform, 'OS', 'android');
  const onChange = jest.fn();
  await render(field(onChange));
  await fireEvent.press(screen.getByTestId('field'));
  expect(onChange).not.toHaveBeenCalled();
  os.restore();
});

it('leaves other optional dates empty when opened', async () => {
  const os = jest.replaceProperty(Platform, 'OS', 'ios');
  const onChange = jest.fn();
  await render(field(onChange, false));
  await fireEvent.press(screen.getByTestId('field'));
  expect(onChange).not.toHaveBeenCalled();
  os.restore();
});
