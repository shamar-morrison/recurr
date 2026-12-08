import { render } from '@testing-library/react-native';
import React from 'react';

import { ServiceSelectorModal } from '@/src/components/ServiceSelectorModal';
import { BaseModal } from '@/src/components/ui/BaseModal';
import { useCustomServices } from '@/src/features/services/useCustomServices';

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
jest.mock('@legendapp/list', () => ({ LegendList: () => null }));
jest.mock('@/src/components/ui/BaseModal', () => ({ BaseModal: jest.fn(() => null) }));

it('starts service lookup only when tapped and forwards close and reopen to the native modal', async () => {
  const props = { onSelect: jest.fn(), onClose: jest.fn() };
  const picker = (visible: boolean) => <ServiceSelectorModal {...props} visible={visible} />;
  const view = await render(picker(false));
  expect(useCustomServices).not.toHaveBeenCalled();
  expect(BaseModal).not.toHaveBeenCalled();

  for (const visible of [true, false, true]) {
    jest.mocked(BaseModal).mockClear();
    await view.rerender(picker(visible));
    expect(jest.mocked(BaseModal).mock.lastCall?.[0].visible).toBe(visible);
  }
  expect(useCustomServices).toHaveBeenCalled();
});
