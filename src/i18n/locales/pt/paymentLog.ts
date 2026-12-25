import type { Strings } from '../types';
import type en from '../en/paymentLog';

const paymentLog: Strings<typeof en> = {
  title: 'Registrar pagamento',
  scheduled: 'Previsto para {{date}} · {{price}}',
  amountPaid: 'Valor pago',
  currency: 'Moeda',
  paidOn: 'Pago em',
  receipts: 'Recibos',
  confirmPaid: 'Confirmar pagamento',
  skip: 'Pular este pagamento',
  undo: 'Desfazer registro',
  notFuture: 'Escolha hoje ou uma data anterior.',
  saveFailed: 'Não foi possível salvar o pagamento.',
};
export default paymentLog;
