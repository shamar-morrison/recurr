import type en from '../en/spending';
import type { Strings } from '../types';

const spending: Strings<typeof en> = {
  thisMonth: 'Este mes',
  thisMonthAmount: 'Este mes: {{amount}}',
  noCharges: 'Sin cobros este mes',
  nothingMore: 'No queda nada por pagar este mes',
  stillToCome: 'Faltan {{amount}}',
  activeThisMonth: 'Suscripciones activas este mes',
  hint: 'Toca para ver tu tendencia',
  trend: 'Tendencia de gasto',
  showThisMonth: 'Ver este mes',
  showTrend: 'Ver tendencia de gasto',
  trendLater: 'Tu tendencia aparecerá a partir del segundo mes',
  newThisMonth: 'Nuevo este mes',
  sameAsLastMonth: 'Igual que el mes pasado',
  upVsLastMonth: '▲ {{percent}} % frente al mes pasado',
  downVsLastMonth: '▼ {{percent}} % frente al mes pasado',
  chartSummary_one:
    'Gasto durante {{count}} mes, de {{from}} en {{fromMonth}} a {{to}} en {{toMonth}}',
  chartSummary_other:
    'Gasto durante {{count}} meses, de {{from}} en {{fromMonth}} a {{to}} en {{toMonth}}',
  chartPlain: '{{summary}}.',
  chartNew: '{{summary}}, nuevo este mes.',
  chartUp: '{{summary}}, un {{percent}} % más que el mes pasado.',
  chartDown: '{{summary}}, un {{percent}} % menos que el mes pasado.',
};
export default spending;
