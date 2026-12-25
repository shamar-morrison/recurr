import type { Strings } from '../types';
import type en from '../en/labels';

const labels: Strings<typeof en> = {
  // Adverbs, not "Alle 2 Wochen": some sentences show them in lower case.
  cycle: {
    weekly: 'Wöchentlich',
    biweekly: 'Zweiwöchentlich',
    monthly: 'Monatlich',
    quarterly: 'Vierteljährlich',
    semiannual: 'Halbjährlich',
    yearly: 'Jährlich',
    oneTime: 'Einmalig',
  },
  cyclePhrase: {
    oneTime: 'Einmalig',
    weekly: 'Wöchentlich',
    biweekly: 'Zweiwöchentlich',
    monthly: 'Monatlich',
    quarterly: 'Vierteljährlich',
    semiannual: 'Halbjährlich',
    yearly: 'Jährlich',
  },
  reminder: {
    none: 'Keine',
    daysBefore_one: '{{count}} Tag vorher',
    daysBefore_other: '{{count}} Tage vorher',
    weeksBefore_one: '{{count}} Woche vorher',
    weeksBefore_other: '{{count}} Wochen vorher',
    monthBefore: '1 Monat vorher',
  },
  category: {
    streaming: 'Streaming',
    music: 'Musik',
    software: 'Software',
    utilities: 'Haushalt',
    health: 'Gesundheit',
    food: 'Essen',
    education: 'Bildung',
    shopping: 'Shopping',
    ai: 'KI',
    other: 'Sonstiges',
  },
  paymentMethod: {
    creditCard: 'Kreditkarte',
    debitCard: 'Debitkarte',
    payPal: 'PayPal',
    applePay: 'Apple Pay',
    googlePay: 'Google Pay',
    bankTransfer: 'Überweisung',
    cash: 'Bargeld',
    other: 'Andere',
  },
  status: {
    active: 'Aktiv',
    paused: 'Pausiert',
    archived: 'Archiviert',
  },
};
export default labels;
