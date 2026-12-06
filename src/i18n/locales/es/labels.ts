import type { Strings } from '../types';
import type en from '../en/labels';

const labels: Strings<typeof en> = {
  cycle: {
    weekly: 'Semanal',
    biweekly: 'Quincenal',
    monthly: 'Mensual',
    quarterly: 'Trimestral',
    semiannual: 'Semestral',
    yearly: 'Anual',
    oneTime: 'Pago único',
  },
  cyclePhrase: {
    oneTime: 'Pago único',
    weekly: 'Semanal',
    biweekly: 'Cada 2 semanas',
    monthly: 'Mensual',
    quarterly: 'Cada 3 meses',
    semiannual: 'Cada 6 meses',
    yearly: 'Anual',
  },
  reminder: {
    none: 'Ninguno',
    daysBefore_one: '{{count}} día antes',
    daysBefore_other: '{{count}} días antes',
    weeksBefore_one: '{{count}} semana antes',
    weeksBefore_other: '{{count}} semanas antes',
    monthBefore: '1 mes antes',
  },
  category: {
    streaming: 'Streaming',
    music: 'Música',
    software: 'Software',
    utilities: 'Servicios',
    health: 'Salud',
    food: 'Comida',
    education: 'Educación',
    shopping: 'Compras',
    ai: 'IA',
    other: 'Otros',
  },
  paymentMethod: {
    creditCard: 'Tarjeta de crédito',
    debitCard: 'Tarjeta de débito',
    payPal: 'PayPal',
    applePay: 'Apple Pay',
    googlePay: 'Google Pay',
    bankTransfer: 'Transferencia bancaria',
    cash: 'Efectivo',
    other: 'Otro',
  },
  status: {
    active: 'Activa',
    paused: 'En pausa',
    archived: 'Archivada',
  },
};
export default labels;
