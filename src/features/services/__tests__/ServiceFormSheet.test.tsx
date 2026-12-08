import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { Alert } from 'react-native';

import { type CustomService, SERVICE_COLORS } from '@/src/constants/customServices';
import { ServiceFormSheet, serviceNameProblem } from '../ServiceFormSheet';

jest.mock('@/src/context/ThemeContext', () => {
  const { LightColors } = jest.requireActual('@/constants/colors');
  return { useTheme: () => ({ colors: LightColors, isDark: false }) };
});
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual('react-native');
  return { SafeAreaView: View };
});
jest.mock('@/src/features/subscriptions/hooks', () => ({
  useCategories: () => ({
    allCategories: ['Streaming', 'Music', 'Other'],
    customCategories: [],
    addCategory: jest.fn(),
    isLoading: false,
  }),
}));
// The category dropdown stands in as a button that picks Music.
jest.mock('@/src/features/subscriptions/components/CategoryField', () => {
  const { Pressable, Text } = jest.requireActual('react-native');
  return {
    CategoryField: ({ value, onSelect }: { value: string; onSelect: (v: string) => void }) => (
      <Pressable testID="categoryField" onPress={() => onSelect('Music')}>
        <Text>{value}</Text>
      </Pressable>
    ),
  };
});
jest.mock('@/src/lib/firestore', () => ({
  getFirestoreErrorMessage: (e: Error) => e.message,
}));
const mockLogo = jest.fn();
jest.mock('@/src/components/ServiceLogo', () => ({
  ServiceLogo: (props: object) => {
    mockLogo(props);
    return null;
  },
}));

const gym: CustomService = {
  id: 'g',
  name: 'Gym',
  category: 'Other',
  color: SERVICE_COLORS[2],
  websiteUrl: 'gym.example',
  notes: 'Front desk cancels',
  createdAt: 0,
};

const open = async (props: Partial<React.ComponentProps<typeof ServiceFormSheet>> = {}) => {
  const onSave = jest.fn().mockResolvedValue(undefined);
  const onClose = jest.fn();
  await render(
    <ServiceFormSheet visible customServices={[gym]} onSave={onSave} onClose={onClose} {...props} />
  );
  return { onSave: (props.onSave as jest.Mock) ?? onSave, onClose };
};
const save = () => screen.getByTestId('serviceFormSave');

describe('serviceNameProblem', () => {
  it('finds a name taken by one of yours or one in the list, ignoring case', () => {
    expect(serviceNameProblem('gym ', [gym])).toEqual({ kind: 'custom', name: 'Gym' });
    expect(serviceNameProblem('netflix', [gym])).toEqual({ kind: 'builtIn', name: 'Netflix' });
    expect(serviceNameProblem('Gym', [gym], 'g')).toBeNull();
    expect(serviceNameProblem('', [gym])).toBeNull();
  });
});

it('makes a new service from every field, and closes', async () => {
  const { onSave, onClose } = await open();
  expect(screen.getByText('New service')).toBeTruthy();
  expect(save()).toBeDisabled();
  await fireEvent.changeText(screen.getByTestId('serviceFormName'), '  Pottery Club ');
  await fireEvent.press(screen.getByTestId('categoryField'));
  await fireEvent.changeText(screen.getByTestId('serviceFormWebsite'), 'pottery.example');
  await fireEvent.press(screen.getByTestId(`serviceFormColor_${SERVICE_COLORS[4]}`));
  await fireEvent.changeText(screen.getByTestId('serviceFormNotes'), 'Cancel by email');
  // The preview shows it as it'll look.
  expect(mockLogo).toHaveBeenLastCalledWith(
    expect.objectContaining({
      serviceName: 'Pottery Club',
      fallbackBackgroundColor: SERVICE_COLORS[4],
    })
  );
  await fireEvent.press(save());
  expect(onSave).toHaveBeenCalledWith({
    name: 'Pottery Club',
    category: 'Music',
    color: SERVICE_COLORS[4],
    websiteUrl: 'pottery.example',
    notes: 'Cancel by email',
  });
  expect(onClose).toHaveBeenCalled();
});

it('says under the name when it’s taken, and won’t save', async () => {
  const { onSave } = await open();
  await fireEvent.changeText(screen.getByTestId('serviceFormName'), 'gym');
  expect(screen.getByTestId('serviceFormProblem')).toHaveTextContent(
    'You already have a service called “Gym”.'
  );
  expect(save()).toBeDisabled();
  await fireEvent.changeText(screen.getByTestId('serviceFormName'), 'Netflix');
  expect(screen.getByTestId('serviceFormProblem')).toHaveTextContent(
    '“Netflix” is already in the list. Pick it there instead.'
  );
  await fireEvent.press(save());
  expect(onSave).not.toHaveBeenCalled();
});

it('starts a new service from the name it was given', async () => {
  await open({ initialName: ' Pottery ' });
  expect(screen.getByTestId('serviceFormName').props.value).toBe('Pottery');
  expect(save()).toBeEnabled();
});

it('edits a service without losing its notes', async () => {
  const { onSave } = await open({ editing: gym });
  expect(screen.getByText('Edit service')).toBeTruthy();
  expect(screen.getByTestId('serviceFormNotes').props.value).toBe('Front desk cancels');
  await fireEvent.press(screen.getByTestId(`serviceFormColor_${SERVICE_COLORS[0]}`));
  await fireEvent.press(save());
  expect(onSave).toHaveBeenCalledWith({
    name: 'Gym',
    category: 'Other',
    color: SERVICE_COLORS[0],
    websiteUrl: 'gym.example',
    notes: 'Front desk cancels',
  });
});

it('stays open and says so when saving fails', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const { onClose } = await open({
    initialName: 'Pottery',
    onSave: jest.fn().mockRejectedValue(new Error('Offline')),
  });
  await fireEvent.press(save());
  expect(alert).toHaveBeenCalledWith('Couldn’t save the service', expect.any(String));
  expect(onClose).not.toHaveBeenCalled();
  expect(save()).toBeEnabled();
});
