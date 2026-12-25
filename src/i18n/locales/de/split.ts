import type { Strings } from '../types';
import type en from '../en/split';

const split: Strings<typeof en> = {
  toggle: 'Kosten teilen',
  toggleHint: 'Summen und Budgets zählen nur deinen Anteil',
  people: 'Geteilt durch',
  peopleCount: '{{count}} Personen',
  others_one: 'Du + {{count}} weitere Person',
  others_other: 'Du + {{count}} weitere Personen',
  fewer: 'Weniger Personen',
  more: 'Mehr Personen',
  share: 'Dein Anteil',
  equal: 'Gleich',
  custom: 'Eigener',
  percentLabel: 'Dein Anteil in Prozent',
  percentRange: 'Dein Anteil muss eine ganze Zahl von 1 bis 99 % sein.',
  preview: 'Dein Anteil: {{share}} von {{total}}',
  ofTotal: 'von {{total}}',
  badge: '÷{{count}}',
  badgeA11y: 'Geteilt durch {{count}}',
  cardA11y: 'dein Anteil {{share}} von {{total}}',
  detailsLabel: 'Geteilt durch {{count}}',
  detailsValue: '{{share}} ({{percent}} %)',
  fullBill: 'Gesamt {{amount}}',
  withShare: '{{total}} (dein Anteil {{share}})',
  splitWays: 'geteilt durch {{count}}',
};
export default split;
