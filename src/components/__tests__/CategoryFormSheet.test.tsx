import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { Alert } from 'react-native';

import { CategoryFormSheet, takenCategory } from '@/src/components/CategoryFormSheet';
import { SERVICE_COLORS } from '@/src/constants/customServices';

jest.mock('@/src/context/ThemeContext', () => {
  const { LightColors } = jest.requireActual('@/constants/colors');
  return { useTheme: () => ({ colors: LightColors, isDark: false }) };
});
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual('react-native');
  return { SafeAreaView: View };
});

const CATEGORIES = ['Streaming', 'Music', 'Other', 'Gaming'];
const gaming = { id: 'c1', name: 'Gaming', color: SERVICE_COLORS[3], createdAt: 0 };

const open = async (props: Partial<React.ComponentProps<typeof CategoryFormSheet>> = {}) => {
  const onSave = jest.fn().mockResolvedValue(undefined);
  const onClose = jest.fn();
  await render(
    <CategoryFormSheet
      visible
      existingCategories={CATEGORIES}
      onSave={onSave}
      onClose={onClose}
      {...props}
    />
  );
  return { onSave: (props.onSave as jest.Mock) ?? onSave, onClose };
};
const save = () => screen.getByTestId('categoryEditorSave');
const name = () => screen.getByTestId('categoryEditorInput');

it('finds a name already in use, ignoring case and the one being edited', () => {
  expect(takenCategory(' music ', CATEGORIES)).toBe('Music');
  expect(takenCategory('Gaming', CATEGORIES, 'Gaming')).toBeNull();
  expect(takenCategory('Travel', CATEGORIES)).toBeNull();
});

it('makes a category from its name and color, showing its badge as you go', async () => {
  const { onSave, onClose } = await open();
  expect(screen.getByText('New category')).toBeTruthy();
  expect(save()).toBeDisabled();
  await fireEvent.changeText(name(), '  Travel ');
  await fireEvent.press(screen.getByTestId(`categoryEditorColor_${SERVICE_COLORS[5]}`));
  expect(screen.getByTestId('categoryEditorPreview')).toHaveTextContent(/Travel/i);
  await fireEvent.press(save());
  expect(onSave).toHaveBeenCalledWith({ name: 'Travel', color: SERVICE_COLORS[5] });
  expect(onClose).toHaveBeenCalled();
});

it('says under the name when it’s taken, and won’t save', async () => {
  const { onSave } = await open();
  await fireEvent.changeText(name(), 'music');
  expect(screen.getByTestId('categoryEditorProblem')).toHaveTextContent(
    'There’s already a category called “Music”.'
  );
  await fireEvent.press(save());
  expect(onSave).not.toHaveBeenCalled();
});

it('counts characters only near the limit', async () => {
  await open();
  await fireEvent.changeText(name(), 'Short');
  expect(screen.queryByTestId('categoryEditorCount')).toBeNull();
  await fireEvent.changeText(name(), 'x'.repeat(26));
  expect(screen.getByTestId('categoryEditorCount')).toHaveTextContent('26/30');
});

it('edits a category, keeping its own name allowed', async () => {
  const { onSave } = await open({ editingCategory: gaming });
  expect(screen.getByText('Edit category')).toBeTruthy();
  expect(name().props.value).toBe('Gaming');
  await fireEvent.press(screen.getByTestId(`categoryEditorColor_${SERVICE_COLORS[0]}`));
  await fireEvent.press(save());
  expect(onSave).toHaveBeenCalledWith({ name: 'Gaming', color: SERVICE_COLORS[0] });
});

it('stays open and says so when saving fails', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const { onClose } = await open({ onSave: jest.fn().mockRejectedValue(new Error('Offline')) });
  await fireEvent.changeText(name(), 'Travel');
  await fireEvent.press(save());
  expect(alert).toHaveBeenCalledWith('Couldn’t save the category', 'Offline');
  expect(onClose).not.toHaveBeenCalled();
});
