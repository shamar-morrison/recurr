import type en from '../en/split';
import type { Strings } from '../types';

const split: Strings<typeof en> = {
  toggle: 'Dividir este costo',
  toggleHint: 'Los totales y presupuestos cuentan solo tu parte',
  people: 'Dividir entre',
  peopleCount: '{{count}} personas',
  others_one: 'Tú + {{count}} persona',
  others_other: 'Tú + {{count}} personas',
  fewer: 'Menos personas',
  more: 'Más personas',
  share: 'Tu parte',
  equal: 'Igual',
  custom: 'Personalizada',
  percentLabel: 'Tu parte en porcentaje',
  percentRange: 'Tu parte debe ser un número entero del 1 al 99 %.',
  preview: 'Tu parte: {{share}} de {{total}}',
  ofTotal: 'de {{total}}',
  badge: '÷{{count}}',
  badgeA11y: 'Dividido entre {{count}}',
  cardA11y: 'tu parte {{share}} de {{total}}',
  detailsLabel: 'Compartida entre {{count}}',
  detailsValue: 'Tu parte {{share}} ({{percent}} %)',
  fullBill: 'Total {{amount}}',
  withShare: '{{total}} (tu parte {{share}})',
  savesPerMonth: 'Dividir te ahorra {{amount}} al mes',
  splitWays: 'dividida entre {{count}}',
};
export default split;
