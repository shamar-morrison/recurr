import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { PaymentLogModal } from '../PaymentLogModal';
jest.mock('@/src/context/ThemeContext', () => ({
  useTheme: () => ({ colors: jest.requireActual('@/constants/colors').LightColors }),
}));
jest.mock('@react-native-community/datetimepicker', () => () => null);
const item = { date: new Date(2024, 2, 31), currency: 'USD', amount: 12, isPast: true };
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
