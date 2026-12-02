import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';

import { PriceHistorySection } from '@/src/features/subscriptions/components/PriceHistorySection';
import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';

jest.mock('@/src/context/ThemeContext', () => {
  const { LightColors } = jest.requireActual('@/constants/colors');
  return { useTheme: () => ({ colors: LightColors }) };
});

const fmt = (x: Date) => `${x.getMonth() + 1}/${x.getDate()}/${x.getFullYear()}`;
const changed = makeSubscription({
  amount: 17.99,
  startDate: localDate(2025, 1, 10),
  priceHistory: [
    { amount: 13.99, currency: 'USD', until: localDate(2025, 6, 10) },
    { amount: 15.49, currency: 'USD', until: localDate(2026, 1, 10) },
  ],
});

describe('PriceHistorySection', () => {
  it('renders nothing when the price never changed', async () => {
    await render(
      <PriceHistorySection subscription={makeSubscription()} formatDate={fmt} onUndo={jest.fn()} />
    );
    expect(screen.queryByTestId('priceHistorySection')).toBeNull();
  });

  it('lists price periods newest first with their dates', async () => {
    await render(
      <PriceHistorySection subscription={changed} formatDate={fmt} onUndo={jest.fn()} />
    );
    const prices = screen.getAllByTestId('pricePeriodAmount').map((n) => n.props.children);
    expect(prices).toEqual(['$17.99', '$15.49', '$13.99']);
    expect(screen.getByText('Since 1/10/2026')).toBeTruthy();
    expect(screen.getByText('6/10/2025 – 1/9/2026')).toBeTruthy();
    expect(screen.getByText('1/10/2025 – 6/9/2025')).toBeTruthy();
  });

  it('shows how much each price changed from the one before', async () => {
    await render(
      <PriceHistorySection subscription={changed} formatDate={fmt} onUndo={jest.fn()} />
    );
    expect(screen.getByText('+$2.50 (+16%)')).toBeTruthy();
    expect(screen.getByText('+$1.50 (+11%)')).toBeTruthy();
  });

  it('labels a decrease and a currency switch', async () => {
    const sub = makeSubscription({
      amount: 10,
      currency: 'GBP',
      startDate: localDate(2025, 1, 10),
      priceHistory: [
        { amount: 12, currency: 'USD', until: localDate(2025, 6, 10) },
        { amount: 11, currency: 'GBP', until: localDate(2026, 1, 10) },
      ],
    });
    await render(<PriceHistorySection subscription={sub} formatDate={fmt} onUndo={jest.fn()} />);
    expect(screen.getByText('−£1.00 (−9%)')).toBeTruthy();
    expect(screen.getByText('Currency changed')).toBeTruthy();
  });

  it('offers undo for the latest change', async () => {
    const onUndo = jest.fn();
    await render(<PriceHistorySection subscription={changed} formatDate={fmt} onUndo={onUndo} />);
    await fireEvent.press(screen.getByTestId('priceHistoryUndo'));
    expect(onUndo).toHaveBeenCalled();
  });
});
