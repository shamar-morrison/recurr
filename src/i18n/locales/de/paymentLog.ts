import type { Strings } from '../types';
import type en from '../en/paymentLog';

const paymentLog: Strings<typeof en> = {
  title: 'Zahlung erfassen',
  scheduled: 'Geplant am {{date}} · {{price}}',
  amountPaid: 'Bezahlter Betrag',
  currency: 'Währung',
  paidOn: 'Bezahlt am',
  receipts: 'Belege',
  confirmPaid: 'Zahlung bestätigen',
  skip: 'Diese Zahlung überspringen',
  undo: 'Erfassung rückgängig machen',
  notFuture: 'Wähle heute oder ein früheres Datum.',
  saveFailed: 'Die Zahlung konnte nicht gespeichert werden.',
};
export default paymentLog;
