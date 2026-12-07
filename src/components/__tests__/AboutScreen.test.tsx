import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import React from 'react';
import { Linking } from 'react-native';

import AboutScreen from '@/app/about';
import { BRAND_GRADIENT, PRIVACY_URL, TERMS_URL } from '@/src/constants/brand';

jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  router: { back: jest.fn() },
}));
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual('react-native');
  return { SafeAreaView: View };
});
jest.mock('expo-linear-gradient', () => {
  const { View } = jest.requireActual('react-native');
  return { LinearGradient: (props: object) => <View testID="aboutGradient" {...props} /> };
});
jest.mock('@/src/context/ThemeContext', () => {
  const { LightColors } = jest.requireActual('@/constants/colors');
  return { useTheme: () => ({ colors: LightColors }) };
});
jest.mock('expo-constants', () => ({ expoConfig: { version: '1.3.0' } }));

it('is drawn in the icon’s own gradient, top to bottom', async () => {
  await render(<AboutScreen />);
  const gradient = screen.getByTestId('aboutGradient');
  expect(gradient.props.colors).toEqual(BRAND_GRADIENT.colors);
  expect(gradient.props.start).toEqual({ x: 0.5, y: 0 });
  expect(gradient.props.end).toEqual({ x: 0.5, y: 1 });
});

it('shows the version and links to the legal pages', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
  await render(<AboutScreen />);
  expect(screen.getByTestId('aboutVersion')).toHaveTextContent('Version 1.3.0');
  fireEvent.press(screen.getByTestId('aboutPrivacy'));
  fireEvent.press(screen.getByTestId('aboutTerms'));
  expect(open.mock.calls).toEqual([[PRIVACY_URL], [TERMS_URL]]);
  fireEvent.press(screen.getByLabelText('Back'));
  expect(router.back).toHaveBeenCalled();
});
