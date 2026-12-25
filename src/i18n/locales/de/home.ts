import type { Strings } from '../types';
import type en from '../en/home';

const home: Strings<typeof en> = {
  title: 'Abos',
  headerTitle: 'Meine Abos',
  headerSubtitle: 'Deine regelmäßigen Zahlungen',
  subscription: 'Abo',
  addSubscription: 'Abo hinzufügen',
  addSubscriptionButton: 'Abo hinzufügen',
  paused: 'Pausiert',
  today: 'Heute',
  tomorrow: 'Morgen',
  inDays_one: 'in {{count}} Tag',
  inDays_other: 'in {{count}} Tagen',
  ended: 'Beendet',
  endedSection: 'Beendet ({{count}})',
  until: 'Bis {{date}}',
  budgetLabel: 'Monatliche Kosten und Budget',
  setBudget: 'Monatsbudget festlegen →',
  dismissBudgetHint: 'Budget-Hinweis ausblenden',
  checkingLimit: 'Limit wird geprüft…',
  freeTier: 'Gratis-Version: {{used}}/{{limit}} Abos',
  unlock: 'Freischalten',
  search: 'Suchen',
  sortDate: 'Nächste Abbuchung',
  sortCostDesc: 'Höchste Kosten',
  sortCostAsc: 'Niedrigste Kosten',
  sortName: 'Name (A-Z)',
  filter: 'Filtern',
  all: 'Alle',
  loading: 'Abos werden geladen…',
  loadError: 'Abos konnten nicht geladen werden',
  loadErrorHint:
    'Zum Aktualisieren nach unten ziehen. Wenn es weiter passiert, melde dich ab und wieder an.',
  emptyTitle: 'Füge dein erstes Abo hinzu',
  emptyHint:
    'Beginne mit deinen 3 wichtigsten. Wir schätzen deine monatlichen Ausgaben automatisch.',
  noMatches: 'Keine Treffer',
  noMatchesHint: 'Passe die Suche oder die Filter an.',
};
export default home;
