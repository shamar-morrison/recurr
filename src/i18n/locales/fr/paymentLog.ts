import type { Strings } from '../types';
import type en from '../en/paymentLog';

const paymentLog: Strings<typeof en> = {
  title: 'Enregistrer un paiement',
  scheduled: 'Prévu le {{date}} · {{price}}',
  amountPaid: 'Montant payé',
  currency: 'Devise',
  paidOn: 'Payé le',
  receipts: 'Reçus',
  confirmPaid: 'Confirmer le paiement',
  skip: 'Ignorer ce paiement',
  undo: 'Retirer cet enregistrement',
  notFuture: 'Choisissez aujourd’hui ou une date antérieure.',
  saveFailed: 'Le paiement n’a pas pu être enregistré.',
};
export default paymentLog;
