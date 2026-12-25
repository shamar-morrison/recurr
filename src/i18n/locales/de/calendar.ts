import type { Strings } from '../types';
import type en from '../en/calendar';

const calendar: Strings<typeof en> = {
  tab: 'Kalender',
  headerTitle: 'Mein Kalender',
  headerSubtitle: 'Alle Abbuchungen, Tag für Tag',
  export: 'Abbuchungen in den Kalender eintragen',
  exportPremium: 'Abbuchungen in den Kalender eintragen (Premium)',
  emptyTitle: 'Keine Abbuchungen vorhanden',
  emptyHint: 'Füge ein Abo hinzu, um zu sehen, wann abgebucht wird.',
  previousMonth: 'Vorheriger Monat',
  nextMonth: 'Nächster Monat',
  chargesThisMonth: 'Abbuchungen diesen Monat',
  charges_one: '{{count}} Abbuchung',
  charges_other: '{{count}} Abbuchungen',
  busiest: ' · Spitzentag: {{date}}',
  convertedTo: ' · umgerechnet in {{currency}}',
  noChargesOnDay: 'Keine Abbuchungen an diesem Tag',
  dayA11y_one: '{{count}} Abbuchung, {{total}}',
  dayA11y_other: '{{count}} Abbuchungen, {{total}}',
  dayCharges: '{{day}}, {{charges}}',
  todayCharges: '{{day}}, heute, {{charges}}',
  dayNoCharges: '{{day}}, keine Abbuchungen',
  todayNoCharges: '{{day}}, heute, keine Abbuchungen',
  dueToday: 'Heute fällig',
  estimated: 'Nicht erfasst · geschätzt',
  paid: 'Bezahlt',
  paidOn: 'Bezahlt am {{date}}',
  trialEnds: 'Ende der Testphase · erste Abbuchung · {{status}}',
  nothingToExport: 'Nichts zu exportieren',
  nothingDue_one: 'Im nächsten {{count}} Monat sind keine Abbuchungen fällig.',
  nothingDue_other: 'In den nächsten {{count}} Monaten sind keine Abbuchungen fällig.',
  exportFailed: 'Export fehlgeschlagen',
  exportFailedBody: 'Dein Kalender konnte nicht exportiert werden. Bitte versuche es noch einmal.',
  exportTitle: 'Abbuchungen in deinen Kalender eintragen',
  exportBody_one:
    'Exportiert deine Abbuchungen für {{count}} Monat als Kalendertermine. Dein Kalender aktualisiert sich nicht von selbst. Wenn du Abos änderst, exportiere erneut und lösche Termine, die nicht mehr stimmen.',
  exportBody_other:
    'Exportiert deine Abbuchungen für die nächsten {{count}} Monate als Kalendertermine. Dein Kalender aktualisiert sich nicht von selbst. Wenn du Abos änderst, exportiere erneut und lösche Termine, die nicht mehr stimmen.',
  exportButton: 'Exportieren',
  icsTrial: 'Ende der kostenlosen Testphase: erste Abbuchung.',
  icsCharge: 'Abbuchung ({{cycle}}).',
  icsNote:
    'Aus Recurr exportiert. Wenn du Abos änderst, exportiere erneut und lösche Termine, die nicht mehr stimmen.',
};
export default calendar;
