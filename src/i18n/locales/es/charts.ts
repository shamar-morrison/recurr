import type en from '../en/charts';
import type { Strings } from '../types';

const charts: Strings<typeof en> = {
  byCategory: 'Por categoría',
  noCategoryData: 'No hay datos por categoría',
  moreCategories_one: '+{{count}} categoría más',
  moreCategories_other: '+{{count}} categorías más',
  monthlySpending: 'Gasto mensual',
  noSpendingData: 'No hay datos de gasto',
  tapBar: 'Toca una barra para ver su valor',
  spendingTrend: 'Tendencia de gasto',
  noTrendData: 'No hay datos de tendencia',
  total: 'Total',
  avgPerMonth: 'Prom./mes',
};
export default charts;
