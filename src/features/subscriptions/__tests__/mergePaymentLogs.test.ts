import { mergePaymentLogs } from '../paymentDecisions';

const paid = (recordedAt: number) =>
  ({ status: 'paid', amount: 3, currency: 'USD', paidOn: '2024-01-01', recordedAt }) as const;
const skipped = (recordedAt: number) => ({ status: 'skipped', recordedAt }) as const;

it('keeps the newer record when both copies changed a charge, and a record over an undo', () => {
  const base = { '2024-01-01': paid(1), '2024-02-01': paid(1) };
  expect(
    mergePaymentLogs(
      base,
      { '2024-01-01': skipped(5) },
      { '2024-01-01': skipped(7), '2024-02-01': skipped(6) }
    )
  ).toEqual({ '2024-01-01': skipped(7), '2024-02-01': skipped(6) });
});
