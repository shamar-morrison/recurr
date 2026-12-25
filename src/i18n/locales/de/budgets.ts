import type { Strings } from '../types';
import type en from '../en/budgets';

const budgets: Strings<typeof en> = {
  meterLeft: '{{spent}} von {{limit}} · noch {{amount}}',
  meterOver: '{{spent}} von {{limit}} · {{amount}} zu viel',
  meterTrials: '{{text}} (davon {{amount}} in Testphasen)',
  overOverall: 'Damit liegst du {{over}}/Monat über deinem Monatsbudget ({{limit}}).',
  overCategory: 'Damit liegst du {{over}}/Monat über deinem Budget für {{category}} ({{limit}}).',
  invalidOverall: 'Gib ein gültiges Gesamtbudget ein.',
  invalidCategory: 'Gib ein gültiges Budget für {{name}} ein.',
  costUnavailable: 'Aktuelle Kosten nicht verfügbar',
  costLoading: 'Aktuelle Kosten werden geladen…',
  currently: 'Aktuell {{amount}}/Monat',
  check: 'Prüfe deine Budgets',
  saveFailed: 'Budgets konnten nicht gespeichert werden',
  saveFailedBody:
    'Deine Änderungen konnten nicht gespeichert werden, deshalb gelten wieder deine vorherigen Budgets. Bitte versuche es noch einmal.',
  intro:
    'Budgets erfassen die monatlichen Kosten deiner aktiven Abos. Ein Jahresabo zählt jeden Monat mit einem Zwölftel seines Preises. Lass ein Feld leer, wenn du kein Budget festlegen möchtest.',
  overall: 'GESAMT',
  monthlyBudget: 'Monatsbudget',
  byCategory: 'NACH KATEGORIE',
  premiumTitle: 'Lege ein Budget pro Kategorie fest',
  premiumBody:
    'Sieh, welche Kategorien über dem Budget liegen, und werde gewarnt, bevor du dort etwas hinzufügst. Verfügbar mit Premium.',
  sumHint:
    'Deine Kategoriebudgets ergeben zusammen {{total}}, mehr als dein Gesamtbudget von {{overall}}.',
  save: 'Budgets speichern',
};
export default budgets;
