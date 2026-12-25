import type { Strings } from '../types';
import type en from '../en/split';

const split: Strings<typeof en> = {
  toggle: 'Dividir este custo',
  toggleHint: 'Totais e orçamentos contam só a sua parte',
  people: 'Dividir entre',
  peopleCount: '{{count}} pessoas',
  others_one: 'Você + {{count}} pessoa',
  others_other: 'Você + {{count}} pessoas',
  fewer: 'Menos pessoas',
  more: 'Mais pessoas',
  share: 'Sua parte',
  equal: 'Igual',
  custom: 'Personalizada',
  percentLabel: 'Sua parte em porcentagem',
  percentRange: 'Sua parte deve ser um número inteiro de 1 a 99%.',
  preview: 'Sua parte: {{share}} de {{total}}',
  ofTotal: 'de {{total}}',
  badge: '÷{{count}}',
  badgeA11y: 'Dividida entre {{count}}',
  cardA11y: 'sua parte {{share}} de {{total}}',
  detailsLabel: 'Dividida entre {{count}}',
  detailsValue: '{{share}} ({{percent}}%)',
  fullBill: 'Total {{amount}}',
  withShare: '{{total}} (sua parte {{share}})',
  splitWays: 'dividida entre {{count}}',
};
export default split;
