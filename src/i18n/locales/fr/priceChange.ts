import type { Strings } from '../types';
import type en from '../en/priceChange';

const priceChange: Strings<typeof en> = {
  title: 'Le prix a-t-il changé ?',
  whenTitle: 'Quand a-t-il changé ?',
  save: 'Enregistrer le changement de prix',
  saveFix: 'Corriger les paiements passés',
  changed: 'Le prix a changé',
  changedHint:
    'Les paiements passés restent à {{old}}. {{new}} s’applique à partir de la date que vous choisissez.',
  fix: 'Corriger une erreur',
  fixSince:
    '{{old}} était faux. Les paiements depuis le {{date}} passent à {{new}}. Les prix enregistrés avant sont conservés.',
  fixAll: '{{old}} était faux. Tous les paiements passés passent à {{new}}.',
  fromNext: 'À partir du prochain prélèvement',
  fromEarlier: 'À partir d’une date antérieure',
  between: 'Entre le {{from}} et le {{to}}',
  currencyChanged: 'La devise a changé',
  since: 'Depuis le {{date}}',
  undoLast: 'Rétablir l’ancien prix',
};
export default priceChange;
