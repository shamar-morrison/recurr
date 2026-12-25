import type { Strings } from '../types';
import type en from '../en/notifications';

const notifications: Strings<typeof en> = {
  remindTomorrow: 'Me le rappeler demain',
  enableForReminders:
    'Pour recevoir des rappels de paiement, activez les notifications dans les Paramètres.',
  today: 'aujourd’hui',
  tomorrow: 'demain',
  inDays_one: 'dans {{count}} jour',
  inDays_other: 'dans {{count}} jours',
  trialTitle: '⏳ L’essai gratuit {{name}} se termine {{when}}',
  trialBody:
    'Prélèvement de {{price}} le {{date}}. Résiliez avant si vous ne souhaitez pas le garder.',
  renewalTitle: '📅 {{name}} : renouvellement à venir',
  renewalBody: 'Votre abonnement {{name}} se renouvelle {{when}}, le {{date}}',
  snoozedTitle: '📅 {{name}} : rappel de renouvellement',
  snoozedBody: 'Rappel reporté pour votre abonnement {{name}}',
  weekAhead: 'Votre semaine',
  weekAheadBody_one: '{{count}} prélèvement cette semaine. Ouvrez Recurr pour le voir.',
  weekAheadBody_other: '{{count}} prélèvements cette semaine. Ouvrez Recurr pour les voir.',
  digestLine: '{{name}} {{day}} {{price}}',
  digestTrialLine: '{{name}} {{day}} {{price}} (fin de l’essai)',
  more: '+{{count}}',
  thisWeek: 'Cette semaine : {{charges}} · {{total}}',
};
export default notifications;
