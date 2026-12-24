import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet } from 'react-native';

// A plain view: the real image's test double hides its source and events.
jest.mock('expo-image', () => {
  const { View } = jest.requireActual('react-native');
  return { Image: (props: object) => <View {...props} /> };
});
const mockTheme = { isDark: false };
jest.mock('@/src/features/services/useCustomServices', () => ({
  useCustomServiceColor: (name: string) => (name === 'Gym' ? '#ef4444' : undefined),
}));
jest.mock('@/src/context/ThemeContext', () => {
  const { LightColors } = jest.requireActual('@/constants/colors');
  return { useTheme: () => ({ colors: LightColors, isDark: mockTheme.isDark }) };
});

// The key is read when the module loads.
process.env.EXPO_PUBLIC_LOGO_DEV_PUBLISHABLE_KEY = 'pk_test';
const { ServiceLogo } = require('../ServiceLogo') as typeof import('../ServiceLogo');

const uri = () => screen.getByTestId('serviceLogoImage').props.source.uri as string;

beforeEach(() => {
  mockTheme.isDark = false;
});

it('asks logo.dev for a transparent logo for the app’s theme, failing rather than a monogram', async () => {
  await render(<ServiceLogo serviceName="Netflix" domain="netflix.com" />);
  expect(uri()).toBe(
    'https://img.logo.dev/netflix.com?token=pk_test&format=webp&theme=light&fallback=404'
  );
  mockTheme.isDark = true;
  await render(<ServiceLogo serviceName="Netflix" domain="netflix.com" />);
  expect(uri()).toContain('&theme=dark&');
});

it('shows the letter only until the logo loads, so it can’t show through', async () => {
  await render(<ServiceLogo serviceName="Netflix" domain="netflix.com" />);
  expect(screen.getByTestId('serviceLogoLetter')).toHaveTextContent('N');
  await fireEvent(screen.getByTestId('serviceLogoImage'), 'load', {});
  expect(screen.queryByTestId('serviceLogoLetter')).toBeNull();
});

it('falls back to the letter when there is no logo', async () => {
  await render(<ServiceLogo serviceName="Tiny Gym" domain="tinygym.example" />);
  await fireEvent(screen.getByTestId('serviceLogoImage'), 'error', {});
  expect(screen.queryByTestId('serviceLogoImage')).toBeNull();
  expect(screen.getByText('T')).toBeTruthy();
});

it('draws a custom service’s letter on its own color, in white', async () => {
  await render(<ServiceLogo serviceName="Gym" />);
  const letter = screen.getByText('G');
  expect(StyleSheet.flatten(letter.props.style).color).toBe('#FFFFFF');
  expect(StyleSheet.flatten(letter.parent!.props.style).backgroundColor).toBe('#ef4444');
});

it('keeps the plain tile for a service without a color', async () => {
  const { LightColors } = jest.requireActual('@/constants/colors');
  await render(<ServiceLogo serviceName="Tiny Gym" />);
  const letter = screen.getByText('T');
  expect(StyleSheet.flatten(letter.props.style).color).toBe(LightColors.text);
});

it('pads the logo, unless it fills its tile', async () => {
  const padding = () => StyleSheet.flatten(screen.getByTestId('serviceLogo').props.style).padding;
  await render(<ServiceLogo serviceName="Spotify" domain="spotify.com" />);
  expect(padding()).toBeGreaterThan(0);
  await render(<ServiceLogo serviceName="Spotify" domain="spotify.com" fill />);
  expect(padding()).toBe(0);
});

it('draws a logo with a wide empty margin larger, to match the rest', async () => {
  await render(<ServiceLogo serviceName="Netflix" domain="netflix.com" />);
  expect(StyleSheet.flatten(screen.getByTestId('serviceLogoImage').props.style).transform).toEqual([
    { scale: 2.2 },
  ]);
  await render(<ServiceLogo serviceName="Spotify" domain="spotify.com" />);
  expect(
    StyleSheet.flatten(screen.getByTestId('serviceLogoImage').props.style).transform
  ).toBeUndefined();
});
