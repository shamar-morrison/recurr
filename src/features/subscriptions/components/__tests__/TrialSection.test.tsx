import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';

import { TrialSection } from '@/src/features/subscriptions/components/TrialSection';
import { formatTrialCountdown } from '@/src/features/subscriptions/subscriptionsUtils';

jest.mock('@/src/context/ThemeContext', () => {
  const { LightColors } = jest.requireActual('@/constants/colors');
  return { useTheme: () => ({ colors: LightColors }) };
});
jest.mock('@react-native-community/datetimepicker', () => 'DateTimePicker');

const fmt = (d: Date) => `${d.getMonth() + 1}/${d.getDate()}`;

async function renderSection(overrides: Partial<React.ComponentProps<typeof TrialSection>> = {}) {
  const props: React.ComponentProps<typeof TrialSection> = {
    isTrial: true,
    onToggle: jest.fn(),
    trialStartDate: new Date(2026, 2, 15),
    onTrialStartChange: jest.fn(),
    trialEndDate: new Date(2026, 2, 22),
    onTrialEndChange: jest.fn(),
    onSelectPreset: jest.fn(),
    isPresetSelected: (p) => 'days' in p && p.days === 7,
    formatDate: fmt,
    amountLabel: '$15.49',
    trialHasEnded: false,
    reminderDefaulted: false,
    ...overrides,
  };
  await render(<TrialSection {...props} />);
  return { props };
}

describe('TrialSection', () => {
  it('only shows the toggle when the trial is off', async () => {
    await renderSection({ isTrial: false });
    expect(screen.getByTestId('subscriptionEditorTrialToggle')).toBeTruthy();
    expect(screen.queryByTestId('subscriptionEditorTrialEnd')).toBeNull();
  });

  it('reports toggle changes', async () => {
    const { props } = await renderSection({ isTrial: false });
    await fireEvent(screen.getByTestId('subscriptionEditorTrialToggle'), 'valueChange', true);
    expect(props.onToggle).toHaveBeenCalledWith(true);
  });

  it('shows dates, presets and the first-charge summary when on', async () => {
    await renderSection();
    expect(screen.getByText('3/22')).toBeTruthy();
    expect(screen.getByText(/You’ll first be charged \$15\.49 on 3\/22/)).toBeTruthy();
    expect(screen.getByTestId('subscriptionEditorTrialPreset_7 days')).toBeTruthy();
    expect(screen.getByTestId('subscriptionEditorTrialPreset_custom')).toBeTruthy();
  });

  it('selects a preset', async () => {
    const { props } = await renderSection();
    await fireEvent.press(screen.getByTestId('subscriptionEditorTrialPreset_1 month'));
    expect(props.onSelectPreset).toHaveBeenCalledWith({ months: 1 });
  });

  it('mentions the defaulted reminder', async () => {
    await renderSection({ reminderDefaulted: true });
    expect(screen.getByText(/turned on a reminder 2 days before/)).toBeTruthy();
  });

  it('explains an already-ended trial', async () => {
    await renderSection({ trialHasEnded: true, reminderDefaulted: true });
    expect(screen.getByText(/This trial has ended/)).toBeTruthy();
    expect(screen.queryByText(/turned on a reminder/)).toBeNull();
  });

  it('shows the validation error instead of the summary', async () => {
    await renderSection({ trialError: 'The trial must end after it starts.' });
    expect(screen.getByText('The trial must end after it starts.')).toBeTruthy();
    expect(screen.queryByText(/first be charged/)).toBeNull();
  });
});

describe('formatTrialCountdown', () => {
  it.each([
    [0, 'Trial ends today'],
    [1, 'Trial ends tomorrow'],
    [9, 'Trial ends in 9 days'],
  ])('%d -> %s', (days, text) => {
    expect(formatTrialCountdown(days)).toBe(text);
  });
});
