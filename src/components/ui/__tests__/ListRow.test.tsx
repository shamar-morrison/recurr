import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { Text } from 'react-native';

import { ListRow } from '@/src/components/ui/ListRow';

jest.mock('@/src/context/ThemeContext', () => {
  const { LightColors } = jest.requireActual('@/constants/colors');
  return { useTheme: () => ({ colors: LightColors }) };
});

const icon = <Text>i</Text>;

it('never cuts the label off, and wraps a long value to two lines', async () => {
  await render(
    <ListRow
      icon={icon}
      iconColor="#000"
      iconBg="#fff"
      label="Payments including estimates and more words"
      value="11 months, 4 days"
    />
  );
  expect(screen.getByText('Payments including estimates and more words').props.numberOfLines).toBe(
    undefined
  );
  expect(screen.getByText('11 months, 4 days').props.numberOfLines).toBe(2);
});

it('shows explanatory text under the label rather than beside it', async () => {
  await render(
    <ListRow
      icon={icon}
      iconColor="#000"
      iconBg="#fff"
      label="Cancel online"
      subtitle="Sign in may be needed"
      onPress={jest.fn()}
      showChevron
    />
  );
  const subtitle = screen.getByText('Sign in may be needed');
  expect(subtitle.props.numberOfLines).toBeUndefined();
  // Label and subtitle share the text column; nothing sits beside the label.
  expect(screen.getByText('Cancel online').parent?.parent).toBe(subtitle.parent?.parent);
});

it('is a button when it does something, and respects disabled', async () => {
  const onPress = jest.fn();
  await render(
    <ListRow icon={icon} iconColor="#000" iconBg="#fff" label="Delete" onPress={onPress} disabled />
  );
  const row = screen.getByRole('button');
  expect(row).toBeDisabled();
  fireEvent.press(row);
  expect(onPress).not.toHaveBeenCalled();
});
