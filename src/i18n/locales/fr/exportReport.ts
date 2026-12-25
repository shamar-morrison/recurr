import type { Strings } from '../types';
import type en from '../en/exportReport';

const exportReport: Strings<typeof en> = {
  title: 'Export des abonnements',
  exportedOn: 'Exporté le : {{date}}',
  service: 'Service',
  category: 'Catégorie',
  amount: 'Montant',
  billingCycle: 'Cycle de facturation',
  billingDay: 'Jour de prélèvement',
  paymentMethod: 'Moyen de paiement',
  trialEnds: 'Fin de l’essai',
  total_one: 'Total : {{count}} abonnement',
  total_other: 'Total : {{count}} abonnements',
  dialogTitle: 'Exporter les abonnements',
};
export default exportReport;
