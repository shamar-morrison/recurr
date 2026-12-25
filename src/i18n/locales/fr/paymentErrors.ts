import type { Strings } from '../types';
import type en from '../en/paymentErrors';

const paymentErrors: Strings<typeof en> = {
  dateFormat: 'Utilisez une date au format AAAA-MM-JJ.',
  invalidDate: 'Date de paiement non valide.',
  invalidRecord: 'Enregistrement de paiement non valide.',
  invalidTimestamp: 'Horodatage de l’enregistrement non valide.',
  amountZeroOrMore: 'Saisissez un montant supérieur ou égal à zéro.',
  currency: 'Choisissez une devise prise en charge.',
  paidDate: 'Choisissez la date du paiement.',
  invalidHistory: 'Historique des paiements non valide.',
  future: 'Les paiements futurs ne peuvent pas être enregistrés.',
  changed: 'Ce paiement a changé. Rouvrez-le avant d’enregistrer.',
};
export default paymentErrors;
