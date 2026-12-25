import type { Strings } from '../types';
import type en from '../en/paymentErrors';

const paymentErrors: Strings<typeof en> = {
  dateFormat: 'Use uma data no formato AAAA-MM-DD.',
  invalidDate: 'Data de pagamento inválida.',
  invalidRecord: 'Registro de pagamento inválido.',
  invalidTimestamp: 'Data e hora do registro inválidas.',
  amountZeroOrMore: 'Digite um valor igual ou maior que zero.',
  currency: 'Escolha uma moeda compatível.',
  paidDate: 'Escolha a data em que foi pago.',
  invalidHistory: 'Histórico de pagamentos inválido.',
  future: 'Não é possível registrar pagamentos futuros.',
  changed: 'Este pagamento mudou. Abra-o de novo antes de salvar.',
};
export default paymentErrors;
