import { act, screen } from '@testing-library/react-native';
import { router, Tabs, useSegments } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import React from 'react';
import { Text } from 'react-native';

import * as TabStack from '@/app/(tabs)/(home,calendar)/_layout';

// jest.setup stubs the router for screen tests; this one needs the real one.
jest.unmock('expo-router');
jest.mock('@/src/context/ThemeContext', () => {
  const { LightColors } = jest.requireActual('@/constants/colors');
  return { useTheme: () => ({ colors: LightColors }) };
});

/** A stand-in screen that shows where it is: "(tabs)/(calendar)/calendar". */
function Page() {
  return <Text testID="at">{useSegments().join('/')}</Text>;
}
const at = () => screen.getByTestId('at');

/** The real shared stack, with stand-ins for the screens. */
const render = async (initialUrl: string) =>
  await renderRouter(
    {
      _layout: () => <Tabs />,
      '(tabs)/_layout': () => (
        <Tabs>
          <Tabs.Screen name="(home)" />
          <Tabs.Screen name="(calendar)" />
        </Tabs>
      ),
      // Typed for screens without props; the router passes `segment`.
      '(tabs)/(home,calendar)/_layout': {
        ...TabStack,
        default: TabStack.default as unknown as () => React.JSX.Element,
      },
      '(tabs)/(home,calendar)/subscription-details': Page,
      '(tabs)/(home,calendar)/subscription-editor': Page,
      '(tabs)/(home,calendar)/payment-history': Page,
      '(tabs)/(home,calendar)/spending-history': Page,
      '(tabs)/(home)/subscriptions': Page,
      '(tabs)/(calendar)/calendar': Page,
    },
    { initialUrl }
  );

it('opens a subscription from the Calendar inside the Calendar tab', async () => {
  await render('/(tabs)/(calendar)/calendar');
  expect(at()).toHaveTextContent('(tabs)/(calendar)/calendar');
  await act(() => router.push('/subscription-details'));
  expect(at()).toHaveTextContent('(tabs)/(calendar)/subscription-details');
  await act(() => router.push('/subscription-editor'));
  expect(at()).toHaveTextContent('(tabs)/(calendar)/subscription-editor');
  await act(() => router.back());
  await act(() => router.back());
  expect(at()).toHaveTextContent('(tabs)/(calendar)/calendar');
});

it('keeps a subscription opened from Subscriptions in the Subscriptions tab', async () => {
  await render('/(tabs)/(home)/subscriptions');
  await act(() => router.push('/subscription-details'));
  expect(at()).toHaveTextContent('(tabs)/(home)/subscription-details');
  await act(() => router.back());
  expect(at()).toHaveTextContent('(tabs)/(home)/subscriptions');
});

it('starts each tab on its own screen, under its subscription screens', async () => {
  await render('/(tabs)/(calendar)/subscription-details');
  // Back from a deep link lands on the tab's first screen.
  await act(() => router.back());
  expect(at()).toHaveTextContent('(tabs)/(calendar)/calendar');
});
