import type { Strings } from '../types';
import type en from '../en/labels';

const labels: Strings<typeof en> = {
  cycle: {
    weekly: 'Hebdomadaire',
    biweekly: 'Toutes les 2 semaines',
    monthly: 'Mensuel',
    quarterly: 'Trimestriel',
    semiannual: 'Semestriel',
    yearly: 'Annuel',
    oneTime: 'Paiement unique',
  },
  cyclePhrase: {
    oneTime: 'Paiement unique',
    weekly: 'Chaque semaine',
    biweekly: 'Toutes les 2 semaines',
    monthly: 'Chaque mois',
    quarterly: 'Tous les 3 mois',
    semiannual: 'Tous les 6 mois',
    yearly: 'Chaque année',
  },
  reminder: {
    none: 'Aucun',
    daysBefore_one: '{{count}} jour avant',
    daysBefore_other: '{{count}} jours avant',
    weeksBefore_one: '{{count}} semaine avant',
    weeksBefore_other: '{{count}} semaines avant',
    monthBefore: '1 mois avant',
  },
  category: {
    streaming: 'Streaming',
    music: 'Musique',
    software: 'Logiciels',
    utilities: 'Factures',
    health: 'Santé',
    food: 'Alimentation',
    education: 'Éducation',
    shopping: 'Shopping',
    ai: 'IA',
    other: 'Autres',
  },
  paymentMethod: {
    creditCard: 'Carte de crédit',
    debitCard: 'Carte de débit',
    payPal: 'PayPal',
    applePay: 'Apple Pay',
    googlePay: 'Google Pay',
    bankTransfer: 'Virement bancaire',
    cash: 'Espèces',
    other: 'Autre',
  },
  status: {
    active: 'Actif',
    paused: 'Suspendu',
    archived: 'Archivé',
  },
};
export default labels;
