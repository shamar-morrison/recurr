import type en from '../en/spendingHistory';
import type { Strings } from '../types';

const spendingHistory: Strings<typeof en> = {
  title: 'Historial de gastos',
  calculating: 'Calculando el gasto...',
  total: 'Gasto total · incluye estimaciones',
  mixedCurrencies:
    'Tienes suscripciones en varias monedas ({{currencies}}). Los totales se convierten a {{currency}}.',
  includePaused: 'Incluir suscripciones en pausa',
  emptyTitle: 'Sin suscripciones',
  emptyHint: 'Agrega suscripciones para ver tu historial de gastos y tendencias.',
  range6Months: '6 m',
  rangeYtd: 'Este año',
  rangeYear: 'Año',
  rangeAll: 'Todo',
  last6Months: 'Últimos 6 meses',
  yearToDate: 'En lo que va del año',
  allTime: 'Todo el tiempo',
};
export default spendingHistory;
