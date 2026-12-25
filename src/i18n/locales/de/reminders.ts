import type { Strings } from '../types';
import type en from '../en/reminders';

const reminders: Strings<typeof en> = {
  removeTitle: 'Erinnerung entfernen',
  removeBody: 'Erinnerung an die Abbuchung von {{name}} entfernen?',
  removeFailed: 'Die Erinnerung konnte nicht entfernt werden. Bitte versuche es noch einmal.',
  clearAllTitle: 'Alle Erinnerungen entfernen',
  clearAllBody_one: '{{count}} Erinnerung entfernen?',
  clearAllBody_other: 'Alle {{count}} Erinnerungen entfernen?',
  clearAll: 'Alle entfernen',
  partialTitle: 'Teilweise erledigt',
  partialBody:
    'Erinnerungen konnten nicht entfernt werden für: {{names}}. Bitte versuche es noch einmal.',
  successTitle: 'Erledigt',
  clearedAll: 'Alle Erinnerungen wurden entfernt.',
  unexpected: 'Ein unerwarteter Fehler ist aufgetreten. Bitte versuche es noch einmal.',
  snoozeFailed: 'Die Erinnerung konnte nicht verschoben werden. Bitte versuche es noch einmal.',
  trialEndsFirst: 'Testphase endet vorher',
  trialTooSoon:
    'Die kostenlose Testphase von {{name}} endet zu früh, um so lange zu verschieben. Wähle eine kürzere Zeit, damit du vor der Abbuchung erinnert wirst.',
  invalidDate: 'Ungültiges Datum',
  pickFuture: 'Bitte wähle ein Datum in der Zukunft.',
  trialEndsOn:
    'Die kostenlose Testphase von {{name}} endet am {{date}}. Wähle ein früheres Datum, damit du vor der Abbuchung erinnert wirst.',
  notFound: 'Abo nicht gefunden. Bitte versuche es noch einmal.',
  rescheduleFailed: 'Verschieben fehlgeschlagen',
  rescheduleFailedBody:
    'Die Erinnerung konnte nicht neu geplant werden (prüfe die Benachrichtigungsrechte). Der verschobene Termin ist unverändert. Bitte versuche es noch einmal.',
  unsnoozeFailed: 'Das Verschieben konnte nicht aufgehoben werden. Bitte versuche es noch einmal.',
  snoozedTo: 'Verschoben auf {{date}}',
  working: 'Einen Moment…',
  unsnooze: 'Aufheben',
  snooze: 'Verschieben',
  emptyTitle: 'Keine Erinnerungen festgelegt',
  noneFound: 'Keine Erinnerungen gefunden',
  emptyHint:
    'Füge deinen Abos Erinnerungen hinzu, damit du vor der Verlängerung benachrichtigt wirst. Du kannst sie beim Erstellen oder Bearbeiten eines Abos festlegen.',
  noneFoundHint:
    'Keine Erinnerungen für Abos in {{category}} gefunden. Versuche es mit einer anderen Kategorie.',
  viewSubscriptions: 'Abos ansehen',
  clearFilter: 'Filter aufheben',
  count_one: '{{count}} Erinnerung festgelegt',
  count_other: '{{count}} Erinnerungen festgelegt',
  disabledTitle: 'Benachrichtigungen sind deaktiviert',
  disabledBody: 'Du bekommst keine Erinnerungen, bis du sie wieder einschaltest.',
  enable: 'Tippe hier, um Benachrichtigungen einzuschalten',
  filterTitle: 'Nach Kategorie filtern',
  snoozeNamed: '{{name}} verschieben',
  snoozeReminder: 'Erinnerung verschieben',
  trialNoSnooze:
    'Diese kostenlose Testphase endet zu früh zum Verschieben. Kündige jetzt beim Anbieter, wenn du sie nicht behalten möchtest.',
  trialSnoozeNote:
    'Die kostenlose Testphase endet am {{date}}, deshalb kannst du nur bis davor verschieben.',
  snoozeDays_one: 'Um {{count}} Tag verschieben',
  snoozeDays_other: 'Um {{count}} Tage verschieben',
  snoozeWeek: 'Um 1 Woche verschieben',
  customDate: 'Datum wählen…',
  snoozing: 'Wird verschoben…',
  snoozeUntil: 'Auf dieses Datum verschieben',
};
export default reminders;
