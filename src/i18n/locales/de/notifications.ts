import type { Strings } from '../types';
import type en from '../en/notifications';

const notifications: Strings<typeof en> = {
  remindTomorrow: 'Morgen erinnern',
  enableForReminders:
    'Um Zahlungserinnerungen zu bekommen, schalte bitte die Benachrichtigungen in den Einstellungen ein.',
  today: 'heute',
  tomorrow: 'morgen',
  inDays_one: 'in {{count}} Tag',
  inDays_other: 'in {{count}} Tagen',
  trialTitle: '⏳ Kostenlose Testphase von {{name}} endet {{when}}',
  trialBody:
    'Am {{date}} werden {{price}} abgebucht. Kündige vorher, wenn du es nicht behalten möchtest.',
  renewalTitle: '📅 {{name}} verlängert sich bald',
  renewalBody: 'Dein Abo bei {{name}} verlängert sich {{when}}, am {{date}}',
  snoozedTitle: '📅 Erinnerung: {{name}} verlängert sich',
  snoozedBody: 'Verschobene Erinnerung an dein Abo bei {{name}}',
  weekAhead: 'Deine Woche',
  weekAheadBody_one: '{{count}} Abbuchung diese Woche. Öffne Recurr, um sie zu sehen.',
  weekAheadBody_other: '{{count}} Abbuchungen diese Woche. Öffne Recurr, um sie zu sehen.',
  digestLine: '{{name}} {{day}} {{price}}',
  digestTrialLine: '{{name}} {{day}} {{price}} (Testphase endet)',
  more: '+{{count}} weitere',
  thisWeek: 'Diese Woche: {{charges}} · {{total}}',
};
export default notifications;
