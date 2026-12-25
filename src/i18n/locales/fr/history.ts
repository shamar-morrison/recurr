import type { Strings } from '../types';
import type en from '../en/history';

const history: Strings<typeof en> = {
  title: 'Historique des paiements',
  reopen: 'Rouvrez le paiement pour continuer.',
  paidOn: 'Payé · {{date}}',
  skipped: 'Ignoré',
  estimated: 'Estimé',
  upcoming: 'À venir',
  newPrice: ' · Nouveau prix',
  receipts_one: '{{count}} reçu',
  receipts_other: '{{count}} reçus',
  past: 'Passés',
  totalSoFar: 'Total à ce jour',
  since: 'Depuis',
  filterAll: 'Tous',
  filterToConfirm: 'À confirmer',
  filterPaid: 'Payés',
  filterSkipped: 'Ignorés',
  tapToLog: 'Touchez un prélèvement passé pour l’enregistrer.',
  yearSummary_one: '{{count}} prélèvement · {{total}}',
  yearSummary_other: '{{count}} prélèvements · {{total}}',
  noPast: 'Rien n’a encore été prélevé.',
  noUpcoming: 'Aucun prélèvement à venir.',
};
export default history;
