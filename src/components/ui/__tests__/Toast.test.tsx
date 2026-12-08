import { act, render, screen } from '@testing-library/react-native';
import React from 'react';
import { AccessibilityInfo } from 'react-native';

import { Toast, TOAST_MS } from '../Toast';

jest.mock('@/src/context/ThemeContext', () => {
  const { LightColors } = jest.requireActual('@/constants/colors');
  return { useTheme: () => ({ colors: LightColors, isDark: false }) };
});

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

it('says its message, reads it out, and goes after a moment', async () => {
  const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
  const onHide = jest.fn();
  await render(<Toast message="Pick a date first" id={1} onHide={onHide} testID="toast" />);
  expect(screen.getByTestId('toast')).toHaveTextContent('Pick a date first');
  expect(announce).toHaveBeenCalledWith('Pick a date first');
  await act(() => jest.advanceTimersByTime(TOAST_MS - 1));
  expect(onHide).not.toHaveBeenCalled();
  await act(() => jest.advanceTimersByTime(1));
  expect(onHide).toHaveBeenCalledTimes(1);
});

it('shows nothing without a message', async () => {
  await render(<Toast message={null} id={0} onHide={jest.fn()} testID="toast" />);
  expect(screen.queryByTestId('toast')).toBeNull();
});
