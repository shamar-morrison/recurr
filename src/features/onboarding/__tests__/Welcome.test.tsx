import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';

import { Welcome } from '../Welcome';

let mockReduceMotion = false;
jest.mock('@/src/hooks/useReduceMotionSetting', () => ({
  useReduceMotionSetting: () => mockReduceMotion,
}));
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual('react-native');
  return { SafeAreaView: View };
});

const open = async () => {
  const onStart = jest.fn();
  const onSignIn = jest.fn();
  await render(<Welcome onStart={onStart} onSignIn={onSignIn} />);
  return { onStart, onSignIn };
};

afterEach(() => {
  mockReduceMotion = false;
});

it('welcomes, and starts onboarding', async () => {
  const { onStart, onSignIn } = await open();
  expect(screen.getByRole('header')).toHaveTextContent('Every subscription, in one place');
  await fireEvent.press(screen.getByTestId('welcomeStart'));
  expect(onStart).toHaveBeenCalled();
  expect(onSignIn).not.toHaveBeenCalled();
});

it('lets someone with an account go straight to sign-in', async () => {
  const { onSignIn } = await open();
  expect(screen.getByTestId('welcomeSignIn')).toHaveTextContent('I already have an account');
  await fireEvent.press(screen.getByTestId('welcomeSignIn'));
  expect(onSignIn).toHaveBeenCalled();
});

it('shows everything at once with reduce motion on', async () => {
  mockReduceMotion = true;
  await open();
  expect(screen.getByTestId('welcomeStart')).toBeTruthy();
  expect(screen.getByTestId('welcomeContent')).toBeTruthy();
});
