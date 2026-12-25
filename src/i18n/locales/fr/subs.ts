import type { Strings } from '../types';
import type en from '../en/subs';

const subs: Strings<typeof en> = {
  trialEndsToday: 'L’essai se termine aujourd’hui',
  trialEndsTomorrow: 'L’essai se termine demain',
  trialEndsInDays_one: 'L’essai se termine dans {{count}} jour',
  trialEndsInDays_other: 'L’essai se termine dans {{count}} jours',
  notStarted: 'Pas commencé',
  years_one: '{{count}} an',
  years_other: '{{count}} ans',
  months_one: '{{count}} mois',
  months_other: '{{count}} mois',
  days_one: '{{count}} jour',
  days_other: '{{count}} jours',
  billedAppStore: 'Facturé via l’App Store',
  billedGooglePlay: 'Facturé via Google Play',
  cancelOn: 'Résilier sur {{name}}',
};
export default subs;
