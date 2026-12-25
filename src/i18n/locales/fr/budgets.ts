import type { Strings } from '../types';
import type en from '../en/budgets';

const budgets: Strings<typeof en> = {
  meterLeft: '{{spent}} sur {{limit}} · reste {{amount}}',
  meterOver: '{{spent}} sur {{limit}} · dépassé de {{amount}}',
  meterTrials: '{{text}} (dont {{amount}} d’essais)',
  overOverall: 'Vous dépasseriez votre budget mensuel ({{limit}}) de {{over}}/mois.',
  overCategory: 'Vous dépasseriez votre budget {{category}} ({{limit}}) de {{over}}/mois.',
  invalidOverall: 'Saisissez un budget global valide.',
  invalidCategory: 'Saisissez un budget valide pour {{name}}.',
  costUnavailable: 'Coût actuel indisponible',
  costLoading: 'Chargement du coût actuel…',
  currently: 'Actuellement {{amount}}/mois',
  check: 'Vérifiez vos budgets',
  saveFailed: 'Impossible d’enregistrer les budgets',
  saveFailedBody:
    'Vos modifications n’ont pas pu être enregistrées : vos budgets précédents ont été rétablis. Veuillez réessayer.',
  intro:
    'Les budgets suivent le coût mensuel de vos abonnements actifs. Un abonnement annuel compte chaque mois pour un douzième de son prix. Laissez un champ vide pour ne pas fixer de budget.',
  overall: 'GLOBAL',
  monthlyBudget: 'Budget mensuel',
  byCategory: 'PAR CATÉGORIE',
  premiumTitle: 'Fixez un budget par catégorie',
  premiumBody:
    'Voyez quelles catégories dépassent leur budget et recevez une alerte avant d’y ajouter un abonnement. Disponible avec Premium.',
  sumHint:
    'Vos budgets par catégorie totalisent {{total}}, soit plus que votre budget global de {{overall}}.',
  save: 'Enregistrer les budgets',
};
export default budgets;
