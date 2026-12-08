import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { PaymentLogModal } from '../PaymentLogModal';
jest.mock('@/src/context/ThemeContext', () => ({
  useTheme: () => ({ colors: jest.requireActual('@/constants/colors').LightColors }),
}));
jest.mock('@react-native-community/datetimepicker', () => () => null);
jest.mock('@/src/features/attachments/components/AttachmentsPanel', () => {
  const { Text: MockText } = jest.requireActual('react-native');
  return {
    AttachmentsPanel: (p: { subscriptionId: string; chargeDate: string }) => (
      <MockText testID="receipts">{`${p.subscriptionId} ${p.chargeDate}`}</MockText>
    ),
  };
});
const item = {
  date: new Date(2024, 2, 31),
  currency: 'USD',
  amount: 12,
  myAmount: 12,
  isPast: true,
};
it('records a free renewal as paid and leaves the editor open on a failed save', async () => {
  const onSave = jest
      .fn()
      .mockRejectedValueOnce(new Error('Offline'))
      .mockResolvedValueOnce(undefined),
    onClose = jest.fn();
  await render(
    <PaymentLogModal
      item={item}
      expected={null}
      onSave={onSave}
      onClose={onClose}
      formatDate={() => 'March 31'}
    />
  );
  await fireEvent.changeText(screen.getByLabelText('Amount paid'), '0');
  await fireEvent.press(screen.getByText('Confirm paid'));
  expect(screen.getByText('Offline')).toBeTruthy();
  expect(onClose).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByText('Confirm paid'));
  expect(onSave).toHaveBeenLastCalledWith({
    due: '2024-03-31',
    expected: null,
    next: {
      status: 'paid',
      recordedAt: expect.any(Number),
      amount: 0,
      currency: 'USD',
      paidOn: '2024-03-31',
    },
  });
  expect(onClose).toHaveBeenCalledTimes(1);
});

it('shows the charge’s receipts when it knows the subscription', async () => {
  const props = { item, expected: null, onSave: jest.fn(), onClose: jest.fn() };
  await render(<PaymentLogModal {...props} formatDate={() => 'March 31'} />);
  expect(screen.queryByTestId('receipts')).toBeNull();
  await render(<PaymentLogModal {...props} subscriptionId="s1" formatDate={() => 'March 31'} />);
  expect(screen.getByTestId('receipts')).toHaveTextContent('s1 2024-03-31');
});

it('records the currency picked from the list', async () => {
  const onSave = jest.fn().mockResolvedValue(undefined);
  await render(
    <PaymentLogModal
      item={item}
      expected={null}
      onSave={onSave}
      onClose={jest.fn()}
      formatDate={() => 'March 31'}
    />
  );
  expect(screen.getByTestId('paymentLogCurrency')).toHaveTextContent('USD ($)');
  await fireEvent.press(screen.getByTestId('paymentLogCurrency'));
  await fireEvent.changeText(screen.getByPlaceholderText('Search currencies...'), 'euro');
  await fireEvent.press(screen.getByText('EUR'));
  expect(screen.getByTestId('paymentLogCurrency')).toHaveTextContent('EUR (€)');
  await fireEvent.press(screen.getByText('Confirm paid'));
  expect(onSave).toHaveBeenCalledWith(
    expect.objectContaining({ next: expect.objectContaining({ currency: 'EUR' }) })
  );
});

it('reads a decimal comma in the amount paid', async () => {
  const onSave = jest.fn().mockResolvedValue(undefined);
  await render(
    <PaymentLogModal
      item={item}
      expected={null}
      onSave={onSave}
      onClose={jest.fn()}
      formatDate={() => 'March 31'}
    />
  );
  await fireEvent.changeText(screen.getByLabelText('Amount paid'), '12,50');
  await fireEvent.press(screen.getByText('Confirm paid'));
  expect(onSave).toHaveBeenCalledWith(
    expect.objectContaining({ next: expect.objectContaining({ amount: 12.5 }) })
  );
});
