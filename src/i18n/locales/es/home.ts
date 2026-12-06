import type en from '../en/home';
import type { Strings } from '../types';

const home: Strings<typeof en> = {
  title: 'Suscripciones',
  calendar: 'Calendario',
  addSubscription: 'Agregar suscripción',
  addSubscriptionButton: 'Agregar suscripción',
  paused: 'En pausa',
  today: 'Hoy',
  tomorrow: 'Mañana',
  inDays_one: 'en {{count}} día',
  inDays_other: 'en {{count}} días',
  ended: 'Terminada',
  endedSection: 'Terminadas ({{count}})',
  until: 'Hasta el {{date}}',
  budgetLabel: 'Costo mensual frente al presupuesto',
  setBudget: 'Define un presupuesto mensual →',
  dismissBudgetHint: 'Descartar sugerencia de presupuesto',
  checkingLimit: 'Comprobando el límite…',
  freeTier: 'Plan gratuito: {{used}}/{{limit}} suscripciones',
  unlock: 'Desbloquear',
  search: 'Buscar suscripciones...',
  sortDate: 'Próximo cobro',
  sortCostDesc: 'Costo más alto',
  sortCostAsc: 'Costo más bajo',
  sortName: 'Nombre (A-Z)',
  filter: 'Filtrar',
  all: 'Todas',
  loading: 'Cargando suscripciones…',
  loadError: 'No se pudieron cargar las suscripciones',
  loadErrorHint:
    'Desliza hacia abajo para actualizar. Si sigue pasando, cierra sesión y vuelve a entrar.',
  emptyTitle: 'Agrega tu primera suscripción',
  emptyHint: 'Empieza por tus 3 principales. Calcularemos tu gasto mensual automáticamente.',
  noMatches: 'Sin resultados',
  noMatchesHint: 'Prueba cambiando la búsqueda o los filtros.',
};
export default home;
