import type { Strings } from '../types';
import type en from '../en/spending';

const spending: Strings<typeof en> = {
  thisMonth: 'Este mês',
  thisMonthAmount: 'Este mês: {{amount}}',
  noCharges: 'Nenhuma cobrança neste mês',
  nothingMore: 'Nada mais a pagar neste mês',
  stillToCome: 'Ainda faltam {{amount}}',
  activeThisMonth: 'Assinaturas ativas neste mês',
  trend: 'Tendência de gastos',
  showThisMonth: 'Ver este mês',
  showTrend: 'Ver tendência de gastos',
  trendLater: 'Sua tendência aparece a partir do segundo mês',
  newThisMonth: 'Novo neste mês',
  sameAsLastMonth: 'Igual ao mês passado',
  upVsLastMonth: '▲ {{percent}}% em relação ao mês passado',
  downVsLastMonth: '▼ {{percent}}% em relação ao mês passado',
  chartSummary_one: 'Gastos em {{count}} mês, de {{from}} em {{fromMonth}} a {{to}} em {{toMonth}}',
  chartSummary_other:
    'Gastos em {{count}} meses, de {{from}} em {{fromMonth}} a {{to}} em {{toMonth}}',
  chartPlain: '{{summary}}.',
  chartNew: '{{summary}}, novo neste mês.',
  chartUp: '{{summary}}, {{percent}}% a mais que no mês passado.',
  chartDown: '{{summary}}, {{percent}}% a menos que no mês passado.',
};
export default spending;
