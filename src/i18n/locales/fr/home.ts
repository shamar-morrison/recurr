import type { Strings } from '../types';
import type en from '../en/home';

const home: Strings<typeof en> = {
  title: 'Abonnements',
  headerTitle: 'Mes abonnements',
  headerSubtitle: 'Gérez vos paiements récurrents',
  subscription: 'Abonnement',
  addSubscription: 'Ajouter un abonnement',
  addSubscriptionButton: 'Ajouter un abonnement',
  paused: 'Suspendu',
  today: 'Aujourd’hui',
  tomorrow: 'Demain',
  inDays_one: 'dans {{count}} jour',
  inDays_other: 'dans {{count}} jours',
  ended: 'Terminé',
  endedSection: 'Terminés ({{count}})',
  until: 'Jusqu’au {{date}}',
  budgetLabel: 'Coût mensuel et budget',
  setBudget: 'Fixer un budget mensuel →',
  dismissBudgetHint: 'Masquer la suggestion de budget',
  checkingLimit: 'Vérification de la limite…',
  freeTier: 'Version gratuite : {{used}}/{{limit}} abonnements',
  unlock: 'Débloquer',
  search: 'Rechercher',
  sortDate: 'Prochain prélèvement',
  sortCostDesc: 'Coût le plus élevé',
  sortCostAsc: 'Coût le plus bas',
  sortName: 'Nom (A-Z)',
  filter: 'Filtrer',
  all: 'Toutes',
  loading: 'Chargement des abonnements…',
  loadError: 'Impossible de charger les abonnements',
  loadErrorHint:
    'Tirez vers le bas pour actualiser. Si le problème persiste, déconnectez-vous puis reconnectez-vous.',
  emptyTitle: 'Ajoutez votre premier abonnement',
  emptyHint:
    'Commencez par vos 3 principaux. Nous estimerons automatiquement vos dépenses mensuelles.',
  noMatches: 'Aucun résultat',
  noMatchesHint: 'Essayez de modifier la recherche ou les filtres.',
};
export default home;
