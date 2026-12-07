import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';

import { SplitSection } from '@/src/features/subscriptions/components/SplitSection';

jest.mock('@/src/context/ThemeContext', () => {
  const { LightColors } = jest.requireActual('@/constants/colors');
  return { useTheme: () => ({ colors: LightColors }) };
});

async function renderSection(overrides: Partial<React.ComponentProps<typeof SplitSection>> = {}) {
  const props: React.ComponentProps<typeof SplitSection> = {
    isSplit: true,
    onToggle: jest.fn(),
    people: 4,
    onPeopleChange: jest.fn(),
    custom: false,
    onCustomChange: jest.fn(),
    percentText: '',
    onPercentChange: jest.fn(),
    preview: 'Your share: $5.75 of $22.99',
    error: null,
    ...overrides,
  };
  await render(<SplitSection {...props} />);
  return props;
}

describe('SplitSection', () => {
  it('only shows the switch when the cost is not split', async () => {
    await renderSection({ isSplit: false });
    expect(screen.getByTestId('subscriptionEditorSplitToggle')).toBeTruthy();
    expect(screen.queryByTestId('subscriptionEditorSplitPeople')).toBeNull();
  });

  it('shows the head count, who it is shared with and your share', async () => {
    await renderSection();
    expect(screen.getByTestId('subscriptionEditorSplitPeople')).toHaveTextContent('4 people');
    expect(screen.getByText('You + 3 others')).toBeTruthy();
    expect(screen.getByTestId('subscriptionEditorSplitPreview')).toHaveTextContent(
      'Your share: $5.75 of $22.99'
    );
    expect(screen.queryByTestId('subscriptionEditorSplitPercent')).toBeNull();
    expect(screen.getByTestId('subscriptionEditorSplitEqual')).toBeChecked();
    expect(screen.getByTestId('subscriptionEditorSplitCustom')).not.toBeChecked();
  });

  it('steps the head count and stops at the limits', async () => {
    const props = await renderSection({ people: 2 });
    expect(screen.getByLabelText('Fewer people')).toBeDisabled();
    fireEvent.press(screen.getByLabelText('More people'));
    expect(props.onPeopleChange).toHaveBeenCalledWith(3);
  });

  it('shows the percent field for a custom share, and its error instead of the preview', async () => {
    const props = await renderSection({
      custom: true,
      percentText: '0',
      error: 'Your share must be a whole number from 1 to 99%.',
      preview: null,
    });
    fireEvent.changeText(screen.getByTestId('subscriptionEditorSplitPercent'), '40');
    expect(props.onPercentChange).toHaveBeenCalledWith('40');
    expect(screen.getByText('Your share must be a whole number from 1 to 99%.')).toBeTruthy();
    expect(screen.queryByTestId('subscriptionEditorSplitPreview')).toBeNull();
    fireEvent.press(screen.getByTestId('subscriptionEditorSplitEqual'));
    expect(props.onCustomChange).toHaveBeenCalledWith(false);
  });
});
