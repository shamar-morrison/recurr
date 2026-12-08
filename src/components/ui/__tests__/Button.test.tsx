import { render, screen } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet } from 'react-native';

import { Button } from '@/src/components/ui/Button';
import { SHADOWS } from '@/src/constants/theme';

jest.mock('@/src/context/ThemeContext', () => {
  const { LightColors } = jest.requireActual('@/constants/colors');
  return { useTheme: () => ({ colors: LightColors, isDark: false }) };
});

const elevationOf = (testID: string) =>
  StyleSheet.flatten(screen.getByTestId(testID).props.style).elevation;

it('casts a shadow only under buttons with a background', async () => {
  await render(
    <>
      <Button title="Delete" variant="danger" onPress={() => {}} testID="danger" />
      <Button title="Edit" onPress={() => {}} testID="primary" />
      <Button title="Skip" variant="ghost" onPress={() => {}} testID="ghost" />
      <Button title="Cancel" variant="outline" onPress={() => {}} testID="outline" />
    </>
  );
  expect(elevationOf('danger')).toBe(SHADOWS.md.elevation);
  expect(elevationOf('primary')).toBe(SHADOWS.md.elevation);
  expect(elevationOf('ghost')).toBeUndefined();
  expect(elevationOf('outline')).toBeUndefined();
});
