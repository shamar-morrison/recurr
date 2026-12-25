import type { Strings } from '../types';
import type en from '../en/reminders';

const reminders: Strings<typeof en> = {
  removeTitle: 'Supprimer le rappel',
  removeBody: 'Supprimer le rappel de prélèvement pour {{name}} ?',
  removeFailed: 'Impossible de supprimer le rappel. Veuillez réessayer.',
  clearAllTitle: 'Supprimer tous les rappels',
  clearAllBody_one: 'Supprimer {{count}} rappel de prélèvement ?',
  clearAllBody_other: 'Supprimer les {{count}} rappels de prélèvement ?',
  clearAll: 'Tout supprimer',
  partialTitle: 'Terminé en partie',
  partialBody: 'Impossible de supprimer les rappels pour : {{names}}. Veuillez réessayer.',
  successTitle: 'C’est fait',
  clearedAll: 'Tous les rappels ont été supprimés.',
  unexpected: 'Une erreur inattendue s’est produite. Veuillez réessayer.',
  snoozeFailed: 'Impossible de reporter le rappel. Veuillez réessayer.',
  trialEndsFirst: 'L’essai se termine avant',
  trialTooSoon:
    'L’essai gratuit {{name}} se termine trop tôt pour ce report. Choisissez un délai plus court pour recevoir le rappel avant le prélèvement.',
  invalidDate: 'Date non valide',
  pickFuture: 'Choisissez une date future pour le report.',
  trialEndsOn:
    'L’essai gratuit {{name}} se termine le {{date}}. Choisissez une date antérieure pour recevoir le rappel avant le prélèvement.',
  notFound: 'Abonnement introuvable. Veuillez réessayer.',
  rescheduleFailed: 'Reprogrammation impossible',
  rescheduleFailedBody:
    'Le rappel n’a pas pu être reprogrammé (vérifiez les autorisations de notification). Votre report n’a pas été modifié ; veuillez réessayer.',
  unsnoozeFailed: 'Impossible d’annuler le report. Veuillez réessayer.',
  snoozedTo: 'Reporté au {{date}}',
  working: 'En cours…',
  unsnooze: 'Annuler le report',
  snooze: 'Reporter',
  emptyTitle: 'Aucun rappel défini',
  noneFound: 'Aucun rappel trouvé',
  emptyHint:
    'Ajoutez des rappels à vos abonnements pour recevoir une alerte avant leur renouvellement. Vous pouvez les définir en créant ou en modifiant un abonnement.',
  noneFoundHint: 'Aucun rappel pour les abonnements {{category}}. Essayez une autre catégorie.',
  viewSubscriptions: 'Voir les abonnements',
  clearFilter: 'Effacer le filtre',
  count_one: '{{count}} rappel défini',
  count_other: '{{count}} rappels définis',
  disabledTitle: 'Les notifications sont désactivées',
  disabledBody:
    'Vous ne recevrez aucun rappel de prélèvement tant que vous ne les aurez pas réactivées.',
  enable: 'Touchez ici pour activer les notifications',
  filterTitle: 'Filtrer par catégorie',
  snoozeNamed: 'Reporter {{name}}',
  snoozeReminder: 'Reporter le rappel',
  trialNoSnooze:
    'Cet essai gratuit se termine trop tôt pour être reporté. Résiliez dès maintenant auprès du service si vous ne souhaitez pas le garder.',
  trialSnoozeNote: 'L’essai gratuit se termine le {{date}} : le report ne peut pas aller au-delà.',
  snoozeDays_one: 'Reporter de {{count}} jour',
  snoozeDays_other: 'Reporter de {{count}} jours',
  snoozeWeek: 'Reporter d’une semaine',
  customDate: 'Choisir une date…',
  snoozing: 'Report en cours…',
  snoozeUntil: 'Reporter à cette date',
};
export default reminders;
