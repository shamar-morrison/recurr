import type { Strings } from '../types';
import type en from '../en/digest';

const digest: Strings<typeof en> = {
  notChanged: 'Le réglage du résumé hebdomadaire n’a pas été modifié. Veuillez réessayer.',
  notificationsOff: 'Les notifications sont désactivées',
  allowNotifications: 'Autorisez les notifications de Recurr pour recevoir un résumé hebdomadaire.',
  cantArrive:
    'Votre résumé hebdomadaire ne pourra pas arriver tant que les notifications de Recurr ne sont pas autorisées.',
  turnOn: 'Activer les notifications',
  hint: 'Une notification avec les prélèvements de la semaine. Rien n’est envoyé les semaines sans prélèvement.',
  day: 'JOUR',
  time: 'HEURE',
  change: 'Modifier',
  windowNote:
    'Avant midi, le résumé couvre le jour même et les six suivants. Plus tard, il couvre les sept jours suivants.',
  next: 'Prochain résumé : {{day}} à {{time}}',
  skipped: 'Aucun prélèvement cette semaine-là : il ne sera pas envoyé.',
};
export default digest;
