import type en from '../en/paymentErrors';
import type { Strings } from '../types';

const paymentErrors: Strings<typeof en> = {
  dateFormat: 'Usa una fecha con el formato AAAA-MM-DD.',
  invalidDate: 'Fecha de pago no válida.',
  invalidRecord: 'Registro de pago no válido.',
  invalidTimestamp: 'Marca de tiempo del registro no válida.',
  amountZeroOrMore: 'Ingresa un monto de cero o más.',
  currency: 'Elige una moneda compatible.',
  paidDate: 'Elige la fecha de pago.',
  invalidHistory: 'Historial de pagos no válido.',
  future: 'No se pueden registrar pagos futuros.',
  changed: 'Este pago cambió. Vuelve a abrirlo antes de guardar.',
};
export default paymentErrors;
