import type { Strings } from '../types';
import type en from '../en/history';

const history: Strings<typeof en> = {
  title: 'Zahlungsverlauf',
  reopen: 'Öffne die Zahlung erneut, um fortzufahren.',
  paidOn: 'Bezahlt · {{date}}',
  skipped: 'Übersprungen',
  estimated: 'Geschätzt',
  upcoming: 'Anstehend',
  newPrice: ' · Neuer Preis',
  receipts_one: '{{count}} Beleg',
  receipts_other: '{{count}} Belege',
  past: 'Bisherige',
  totalSoFar: 'Bisher gesamt',
  since: 'Seit',
  filterAll: 'Alle',
  filterToConfirm: 'Zu bestätigen',
  filterPaid: 'Bezahlt',
  filterSkipped: 'Übersprungen',
  tapToLog: 'Tippe auf eine bisherige Abbuchung, um sie zu erfassen.',
  yearSummary_one: '{{count}} Abbuchung · {{total}}',
  yearSummary_other: '{{count}} Abbuchungen · {{total}}',
  noPast: 'Es wurde noch nichts abgebucht.',
  noUpcoming: 'Keine Abbuchungen stehen an.',
};
export default history;
