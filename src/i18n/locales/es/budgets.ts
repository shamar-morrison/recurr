import type en from '../en/budgets';
import type { Strings } from '../types';

const budgets: Strings<typeof en> = {
  meterLeft: '{{spent}} de {{limit}} · quedan {{amount}}',
  meterOver: '{{spent}} de {{limit}} · te pasaste por {{amount}}',
  meterTrials: '{{text}} (incl. {{amount}} en pruebas)',
  overOverall: 'Con esto superas tu presupuesto mensual ({{limit}}) en {{over}}/mes.',
  overCategory: 'Con esto superas tu presupuesto de {{category}} ({{limit}}) en {{over}}/mes.',
  invalidOverall: 'Ingresa un presupuesto general válido.',
  invalidCategory: 'Ingresa un presupuesto válido para {{name}}.',
  costUnavailable: 'Costo actual no disponible',
  costLoading: 'Cargando el costo actual…',
  currently: 'Actualmente {{amount}}/mes',
  check: 'Revisa tus presupuestos',
  saveFailed: 'No se pudieron guardar los presupuestos',
  saveFailedBody:
    'No se pudieron guardar los cambios, así que se restauraron tus presupuestos anteriores. Inténtalo de nuevo.',
  intro:
    'Los presupuestos controlan el costo mensual de tus suscripciones activas. Un plan anual cuenta como la doceava parte de su precio cada mes. Deja un campo vacío para no tener presupuesto.',
  overall: 'GENERAL',
  monthlyBudget: 'Presupuesto mensual',
  byCategory: 'POR CATEGORÍA',
  premiumTitle: 'Define un presupuesto por categoría',
  premiumBody:
    'Mira qué categorías superan su presupuesto y recibe un aviso antes de agregarles más. Disponible con Premium.',
  sumHint:
    'Tus presupuestos por categoría suman {{total}}, más que tu presupuesto general de {{overall}}.',
  save: 'Guardar presupuestos',
};
export default budgets;
