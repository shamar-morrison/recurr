import { fireEvent, render, screen } from '@testing-library/react-native';
import React, { useState } from 'react';
import { Platform } from 'react-native';

import { CategoryField } from '@/src/features/subscriptions/components/CategoryField';

jest.mock('@/src/context/ThemeContext', () => {
  const { LightColors } = jest.requireActual('@/constants/colors');
  return { useTheme: () => ({ colors: LightColors }) };
});

const travel = { id: 'trip', name: 'Travel', color: '#059669', createdAt: 1 };
function Editor({ onCreate = jest.fn() }) {
  const [category, select] = useState('Music');
  return (
    <CategoryField
      value={category}
      onSelect={select}
      categories={['Music', 'Other', 'Travel']}
      customCategories={[travel]}
      onCreate={onCreate}
      disabled={false}
      isLoading={false}
    />
  );
}

it('opens on demand, selects a custom category, and preserves it when a later search is dismissed', async () => {
  await render(<Editor />);
  expect(screen.queryByText('Select Category')).toBeNull();
  await fireEvent.press(screen.getByLabelText('Category: Music'));
  expect(screen.getByTestId('subscriptionEditorCategory_Music')).toBeSelected();
  await fireEvent.changeText(screen.getByPlaceholderText('Search categories…'), ' TrA ');
  await fireEvent.press(screen.getByTestId('subscriptionEditorCategory_Travel'));
  await fireEvent.press(screen.getByLabelText('Category: Travel'));
  expect(screen.getByTestId('subscriptionEditorCategory_Music')).toBeTruthy();
  await fireEvent.changeText(screen.getByPlaceholderText('Search categories…'), 'no match');
  expect(screen.getByText('No matching categories')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('baseModalClose'));
  expect(screen.getByLabelText('Category: Travel')).toBeTruthy();
});

it('can create and select a new category from an empty search on Android', async () => {
  const platform = jest.replaceProperty(Platform, 'OS', 'android');
  try {
    const create = jest.fn().mockResolvedValue({ ...travel, name: 'Books' });
    await render(<Editor onCreate={create} />);
    await fireEvent.press(screen.getByLabelText('Category: Music'));
    await fireEvent.changeText(screen.getByPlaceholderText('Search categories…'), 'Books');
    await fireEvent.press(screen.getByTestId('subscriptionEditorCategoryAdd'));
    await fireEvent.changeText(screen.getByTestId('categoryEditorInput'), 'Books');
    await fireEvent.press(screen.getByTestId('categoryEditorSave'));
    expect(create).toHaveBeenCalledWith({ name: 'Books', color: expect.any(String) });
    expect(screen.getByLabelText('Category: Books')).toBeTruthy();
  } finally {
    platform.restore();
  }
});
