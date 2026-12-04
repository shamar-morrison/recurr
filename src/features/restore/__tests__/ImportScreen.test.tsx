import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import ImportSubscriptionsScreen from '@/app/import-subscriptions';

const mockInsert = jest.fn(async () => {}),
  mockDest = jest.fn();
const mockPick = jest.fn();
jest.mock('expo-file-system', () => ({
  File: class {
    name = 'test.csv';
    static pickFileAsync = () => mockPick();
  },
}));
jest.mock('expo-router', () => ({ Stack: { Screen: () => null } }));
jest.mock('@/src/context/ThemeContext', () => ({
  useTheme: () => ({ colors: jest.requireActual('@/constants/colors').LightColors }),
}));
jest.mock('@/src/features/auth/AuthProvider', () => ({
  useAuth: () => ({
    user: { uid: 'u' },
    isPremium: false,
    settings: { remindDaysBeforeBilling: 0 },
  }),
}));
jest.mock('@/src/features/config/useRemoteConfig', () => ({
  useRemoteConfig: () => ({ freeTierLimit: 1, loading: false }),
}));
jest.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: jest.fn(async () => {}) }),
}));
jest.mock('@/src/features/restore/firestoreRestore', () => ({
  readDestination: (u: string) => mockDest(u),
  insertRestored: (...args: []) => mockInsert(...args),
  restoreReminder: jest.fn(),
}));
const text =
  'Service Name,Category,Amount,Currency,Billing Cycle,Billing Day,Start Date\nMusic plan,Music,8,USD,Monthly,15,2024-01-15';
beforeEach(() => {
  jest.clearAllMocks();
  mockPick.mockResolvedValue({
    size: text.length,
    uri: 'file:///test.csv',
    text: async () => text,
  });
  mockDest.mockResolvedValue({ subscriptions: [], categories: [], revision: 0 });
});
it('previews without writing and requires selection and confirmation', async () => {
  await render(<ImportSubscriptionsScreen />);
  await fireEvent.press(screen.getByText('Choose CSV file'));
  expect(await screen.findByText(/1 new · 0 possible duplicates/)).toBeTruthy();
  expect(mockInsert).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByText('Select new rows'));
  await fireEvent.press(screen.getByText('Restore 1 selected'));
  expect(await screen.findByText(/Restored and synced: 1/)).toBeTruthy();
  expect(mockInsert).toHaveBeenCalledTimes(1);
});
it('allows file inspection offline but does not offer confirmation', async () => {
  mockDest.mockRejectedValue(Error('offline'));
  await render(<ImportSubscriptionsScreen />);
  await fireEvent.press(screen.getByText('Choose CSV file'));
  expect(await screen.findByText('Verify destination account')).toBeTruthy();
  expect(screen.queryByText(/Restore \d selected/)).toBeNull();
  expect(mockInsert).not.toHaveBeenCalled();
});
