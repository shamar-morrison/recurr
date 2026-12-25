import type { Strings } from '../types';
import type en from '../en/split';

const split: Strings<typeof en> = {
  toggle: 'Partager ce coût',
  toggleHint: 'Les totaux et les budgets ne comptent que votre part',
  people: 'Partagé entre',
  peopleCount: '{{count}} personnes',
  others_one: 'Vous + {{count}} personne',
  others_other: 'Vous + {{count}} personnes',
  fewer: 'Moins de personnes',
  more: 'Plus de personnes',
  share: 'Votre part',
  equal: 'Égale',
  custom: 'Personnalisée',
  percentLabel: 'Votre part en pourcentage',
  percentRange: 'Votre part doit être un nombre entier de 1 à 99 %.',
  preview: 'Votre part : {{share}} sur {{total}}',
  ofTotal: 'sur {{total}}',
  badge: '÷{{count}}',
  badgeA11y: 'Partagé entre {{count}}',
  cardA11y: 'votre part {{share}} sur {{total}}',
  detailsLabel: 'Partagé entre {{count}}',
  detailsValue: '{{share}} ({{percent}} %)',
  fullBill: 'Total {{amount}}',
  withShare: '{{total}} (votre part {{share}})',
  splitWays: 'partagé entre {{count}}',
};
export default split;
