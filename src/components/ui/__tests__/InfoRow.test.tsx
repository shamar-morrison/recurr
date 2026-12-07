import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet } from 'react-native';

import { InfoRow } from '@/src/components/ui/InfoRow';
import { StatGrid, StatTile } from '@/src/components/ui/StatTiles';

jest.mock('@/src/context/ThemeContext', () => {
  const { LightColors } = jest.requireActual('@/constants/colors');
  return { useTheme: () => ({ colors: LightColors }) };
});

it('lets a value that does not fit move to its own line instead of squeezing the label', async () => {
  await render(<InfoRow label="Subscribed for" value="11 months, 4 days" testID="row" />);
  const row = screen.getByTestId('row');
  expect(StyleSheet.flatten(row.props.style)).toMatchObject({ flexWrap: 'wrap' });
  expect(row.props.accessibilityLabel).toBe('Subscribed for: 11 months, 4 days');
  expect(screen.getByText('Subscribed for').props.numberOfLines).toBeUndefined();
  expect(screen.getByText('11 months, 4 days').props.numberOfLines).toBeUndefined();
});

it('opens a link when it has one', async () => {
  const onPress = jest.fn();
  await render(<InfoRow label="Website" value="one.google.com" onPress={onPress} />);
  fireEvent.press(screen.getByRole('link'));
  expect(onPress).toHaveBeenCalled();
});

it('puts the value over its label, never beside it', async () => {
  await render(
    <StatGrid>
      <StatTile value="$146.51" label="Total spent" testID="tile" />
    </StatGrid>
  );
  expect(screen.getByTestId('tile').props.accessibilityLabel).toBe('Total spent: $146.51');
  expect(screen.getByText('$146.51').props.numberOfLines).toBeUndefined();
});
