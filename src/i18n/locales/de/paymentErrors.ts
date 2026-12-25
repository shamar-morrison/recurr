import type { Strings } from '../types';
import type en from '../en/paymentErrors';

const paymentErrors: Strings<typeof en> = {
  dateFormat: 'Verwende ein Datum im Format JJJJ-MM-TT.',
  invalidDate: 'Ungültiges Zahlungsdatum.',
  invalidRecord: 'Ungültiger Zahlungseintrag.',
  invalidTimestamp: 'Ungültiger Zeitstempel des Eintrags.',
  amountZeroOrMore: 'Gib einen Betrag von null oder mehr ein.',
  currency: 'Wähle eine unterstützte Währung.',
  paidDate: 'Wähle das Zahlungsdatum.',
  invalidHistory: 'Ungültiger Zahlungsverlauf.',
  future: 'Zukünftige Zahlungen können nicht erfasst werden.',
  changed: 'Diese Zahlung hat sich geändert. Öffne sie vor dem Speichern erneut.',
};
export default paymentErrors;
