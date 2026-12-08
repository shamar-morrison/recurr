import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';

import { ServiceSelectorModal } from '@/src/components/ServiceSelectorModal';
import { BaseModal } from '@/src/components/ui/BaseModal';
import { ServiceFormSheet } from '@/src/features/services/ServiceFormSheet';

const mockAdd = jest.fn();
jest.mock('@/src/features/services/useCustomServices', () => ({
  useCustomServices: () => ({ customServices: [], addService: mockAdd }),
}));
jest.mock('@/src/context/ThemeContext', () => {
  const { LightColors } = jest.requireActual('@/constants/colors');
  return { useTheme: () => ({ colors: LightColors, isDark: false }) };
});
jest.mock('@legendapp/list', () => ({ LegendList: () => null }));
jest.mock('@/src/components/ui/BaseModal', () => ({
  BaseModal: jest.fn(({ children }) => children),
}));
jest.mock('@/src/features/services/ServiceFormSheet', () => ({
  ServiceFormSheet: jest.fn(() => null),
}));

const sheet = () => jest.mocked(ServiceFormSheet).mock.lastCall![0];

it('makes an unlisted service in the shared sheet, starting from the search, and picks it', async () => {
  const onSelect = jest.fn();
  await render(<ServiceSelectorModal visible onSelect={onSelect} onClose={jest.fn()} />);
  await act(() => jest.mocked(BaseModal).mock.lastCall?.[0].onSearchChange?.('Pottery Club'));
  expect(sheet().visible).toBe(false);

  await fireEvent.press(screen.getByTestId('serviceSelectorAdd'));
  expect(sheet()).toEqual(expect.objectContaining({ visible: true, initialName: 'Pottery Club' }));

  mockAdd.mockResolvedValue({ id: 'p', name: 'Pottery Club', category: 'Education' });
  const input = { name: 'Pottery Club', category: 'Education', color: '#000000' };
  await act(() => sheet().onSave(input) as Promise<void>);
  expect(mockAdd).toHaveBeenCalledWith(input);
  expect(onSelect).toHaveBeenCalledWith({ name: 'Pottery Club', category: 'Education' });
});
