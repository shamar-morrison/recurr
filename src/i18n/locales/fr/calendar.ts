import type { Strings } from '../types';
import type en from '../en/calendar';

const calendar: Strings<typeof en> = {
  tab: 'Calendrier',
  headerTitle: 'Mon calendrier',
  headerSubtitle: 'Vos prélèvements, jour par jour',
  export: 'Ajouter les prélèvements au calendrier',
  exportPremium: 'Ajouter les prélèvements au calendrier (Premium)',
  emptyTitle: 'Aucun prélèvement à afficher',
  emptyHint: 'Ajoutez un abonnement pour voir la date de chaque prélèvement.',
  previousMonth: 'Mois précédent',
  nextMonth: 'Mois suivant',
  chargesThisMonth: 'Prélèvements ce mois-ci',
  charges_one: '{{count}} prélèvement',
  charges_other: '{{count}} prélèvements',
  busiest: ' · Jour le plus chargé : {{date}}',
  convertedTo: ' · converti en {{currency}}',
  noChargesOnDay: 'Aucun prélèvement ce jour-là',
  dayA11y_one: '{{count}} prélèvement, {{total}}',
  dayA11y_other: '{{count}} prélèvements, {{total}}',
  dayCharges: '{{day}}, {{charges}}',
  todayCharges: '{{day}}, aujourd’hui, {{charges}}',
  dayNoCharges: '{{day}}, aucun prélèvement',
  todayNoCharges: '{{day}}, aujourd’hui, aucun prélèvement',
  dueToday: 'Prévu aujourd’hui',
  estimated: 'Non enregistré · estimé',
  paid: 'Payé',
  paidOn: 'Payé le {{date}}',
  trialEnds: 'Fin de l’essai · premier prélèvement · {{status}}',
  nothingToExport: 'Rien à exporter',
  nothingDue_one: 'Aucun prélèvement prévu sur {{count}} mois.',
  nothingDue_other: 'Aucun prélèvement prévu dans les {{count}} prochains mois.',
  exportFailed: 'Échec de l’exportation',
  exportFailedBody: 'Impossible d’exporter votre calendrier. Veuillez réessayer.',
  exportTitle: 'Ajoutez les prélèvements à votre calendrier',
  exportBody_one:
    'Exporte vos prélèvements sur {{count}} mois sous forme d’événements. Votre calendrier ne se mettra pas à jour tout seul. Après avoir modifié vos abonnements, exportez à nouveau et supprimez les événements qui ne sont plus valables.',
  exportBody_other:
    'Exporte vos prélèvements des {{count}} prochains mois sous forme d’événements. Votre calendrier ne se mettra pas à jour tout seul. Après avoir modifié vos abonnements, exportez à nouveau et supprimez les événements qui ne sont plus valables.',
  exportButton: 'Exporter',
  icsTrial: 'Fin de l’essai gratuit : premier prélèvement.',
  icsCharge: 'Prélèvement ({{cycle}}).',
  icsNote:
    'Exporté depuis Recurr. Après avoir modifié vos abonnements, exportez à nouveau et supprimez les événements qui ne sont plus valables.',
};
export default calendar;
