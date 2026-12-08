import { act, render } from '@testing-library/react-native';
import * as Localization from 'expo-localization';
import React from 'react';

import { ServiceSelectorModal } from '@/src/components/ServiceSelectorModal';
import { BaseModal } from '@/src/components/ui/BaseModal';
import { syncLocale } from '@/src/i18n';

jest.mock('@/src/features/services/useCustomServices', () => ({
  useCustomServices: jest.fn(() => ({ customServices: [] })),
}));
jest.mock('@/src/features/subscriptions/hooks', () => ({
  useCategories: () => ({ allCategories: [] }),
}));
jest.mock('@/src/lib/firestore', () => ({ getFirestoreErrorMessage: jest.fn() }));
jest.mock('@/src/context/ThemeContext', () => {
  const { LightColors } = jest.requireActual('@/constants/colors');
  return { useTheme: () => ({ colors: LightColors, isDark: false }) };
});
jest.mock('@legendapp/list', () => ({ LegendList: jest.fn(() => null) }));
jest.mock('@/src/components/ui/BaseModal', () => ({
  BaseModal: jest.fn(({ children }) => children),
}));

const { LegendList } = jest.requireMock('@legendapp/list');
const shownNames = () =>
  (jest.mocked(LegendList).mock.lastCall?.[0] as { data: { name: string }[] }).data.map(
    (s) => s.name
  );
const search = (text: string) =>
  act(() => jest.mocked(BaseModal).mock.lastCall?.[0].onSearchChange?.(text));

afterEach(() => syncLocale()); // back to English

it('finds services by their category in the app’s language, and still in English', async () => {
  (Localization.getLocales as jest.Mock).mockReturnValueOnce([
    { languageTag: 'es-MX', languageCode: 'es' },
  ]);
  await syncLocale();
  await render(<ServiceSelectorModal visible onSelect={jest.fn()} onClose={jest.fn()} />);

  await search('música');
  expect(shownNames()).toContain('Spotify');
  await search('music');
  expect(shownNames()).toContain('Spotify');
});
