import { act, screen } from '@testing-library/react-native';
import { router, Tabs, useSegments } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import React from 'react';
import { Text } from 'react-native';

import * as TabStack from '@/app/(tabs)/(home,calendar,insights)/_layout';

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
          <Tabs.Screen name="(insights)" />
        </Tabs>
      ),
      // Typed for screens without props; the router passes `segment`.
      '(tabs)/(home,calendar,insights)/_layout': {
        ...TabStack,
        default: TabStack.default as unknown as () => React.JSX.Element,
      },
      '(tabs)/(home,calendar,insights)/subscription-details': Page,
      '(tabs)/(home,calendar,insights)/subscription-editor': Page,
      '(tabs)/(home,calendar,insights)/payment-history': Page,
      '(tabs)/(home,calendar,insights)/spending-history': Page,
      '(tabs)/(home)/subscriptions': Page,
      '(tabs)/(calendar)/calendar': Page,
      '(tabs)/(insights)/insights': Page,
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

it('opens the spending history and subscriptions from Insights inside the Insights tab', async () => {
  await render('/(tabs)/(insights)/insights');
  expect(at()).toHaveTextContent('(tabs)/(insights)/insights');
  await act(() => router.push('/spending-history'));
  expect(at()).toHaveTextContent('(tabs)/(insights)/spending-history');
  await act(() => router.back());
  expect(at()).toHaveTextContent('(tabs)/(insights)/insights');
  await act(() => router.push('/subscription-details'));
  expect(at()).toHaveTextContent('(tabs)/(insights)/subscription-details');
  await act(() => router.push('/payment-history'));
  expect(at()).toHaveTextContent('(tabs)/(insights)/payment-history');
  await act(() => router.back());
  await act(() => router.back());
  expect(at()).toHaveTextContent('(tabs)/(insights)/insights');
});

it('leaves the Subscriptions tab as it was when Insights opens the history', async () => {
  await render('/(tabs)/(home)/subscriptions');
  await act(() => router.navigate('/(tabs)/(insights)/insights'));
  await act(() => router.push('/spending-history'));
  expect(at()).toHaveTextContent('(tabs)/(insights)/spending-history');
  await act(() => router.navigate('/(tabs)/(home)/subscriptions'));
  expect(at()).toHaveTextContent('(tabs)/(home)/subscriptions');
});
