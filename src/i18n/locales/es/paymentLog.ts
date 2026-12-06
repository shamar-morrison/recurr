import type en from '../en/paymentLog';
import type { Strings } from '../types';

const paymentLog: Strings<typeof en> = {
  title: 'Registrar pago',
  scheduled: 'Programado el {{date}} · {{price}}',
  amountPaid: 'Monto pagado',
  currencyCode: 'Código de moneda',
  paidOn: 'Pagado el',
  receipts: 'Recibos',
  confirmPaid: 'Confirmar pago',
  skip: 'Omitir este pago',
  undo: 'Deshacer registro',
  notFuture: 'Elige hoy o una fecha de pago anterior.',
  saveFailed: 'No se pudo guardar el pago.',
};
export default paymentLog;
