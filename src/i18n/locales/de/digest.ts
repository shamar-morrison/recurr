import type { Strings } from '../types';
import type en from '../en/digest';

const digest: Strings<typeof en> = {
  notChanged:
    'Die Einstellung für die Wochenübersicht wurde nicht geändert. Bitte versuche es noch einmal.',
  notificationsOff: 'Benachrichtigungen sind aus',
  allowNotifications: 'Erlaube Benachrichtigungen für Recurr, um eine Wochenübersicht zu bekommen.',
  cantArrive:
    'Deine Wochenübersicht kann erst ankommen, wenn Benachrichtigungen für Recurr erlaubt sind.',
  turnOn: 'Benachrichtigungen einschalten',
  hint: 'Eine Benachrichtigung mit den Abbuchungen der Woche. Wochen ohne Abbuchungen werden ausgelassen.',
  day: 'TAG',
  time: 'UHRZEIT',
  change: 'Ändern',
  windowNote:
    'Vor 12 Uhr mittags umfasst die Übersicht diesen und die nächsten sechs Tage. Danach umfasst sie die nächsten sieben Tage.',
  next: 'Nächste Übersicht: {{day}} um {{time}}',
  skipped: 'In dieser Woche gibt es keine Abbuchungen, deshalb entfällt sie.',
};
export default digest;
