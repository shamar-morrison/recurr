import type { Strings } from '../types';
import type en from '../en/labels';

const labels: Strings<typeof en> = {
  cycle: {
    weekly: 'Semanal',
    biweekly: 'Quinzenal',
    monthly: 'Mensal',
    quarterly: 'Trimestral',
    semiannual: 'Semestral',
    yearly: 'Anual',
    oneTime: 'Pagamento único',
  },
  cyclePhrase: {
    oneTime: 'Pagamento único',
    weekly: 'Semanal',
    biweekly: 'A cada 2 semanas',
    monthly: 'Mensal',
    quarterly: 'A cada 3 meses',
    semiannual: 'A cada 6 meses',
    yearly: 'Anual',
  },
  reminder: {
    none: 'Nenhum',
    daysBefore_one: '{{count}} dia antes',
    daysBefore_other: '{{count}} dias antes',
    weeksBefore_one: '{{count}} semana antes',
    weeksBefore_other: '{{count}} semanas antes',
    monthBefore: '1 mês antes',
  },
  category: {
    streaming: 'Streaming',
    music: 'Música',
    software: 'Software',
    utilities: 'Contas',
    health: 'Saúde',
    food: 'Alimentação',
    education: 'Educação',
    shopping: 'Compras',
    ai: 'IA',
    other: 'Outros',
  },
  paymentMethod: {
    creditCard: 'Cartão de crédito',
    debitCard: 'Cartão de débito',
    payPal: 'PayPal',
    applePay: 'Apple Pay',
    googlePay: 'Google Pay',
    bankTransfer: 'Transferência bancária',
    cash: 'Dinheiro',
    other: 'Outro',
  },
  status: {
    active: 'Ativa',
    paused: 'Pausada',
    archived: 'Arquivada',
  },
};
export default labels;
