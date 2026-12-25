import type { Strings } from '../types';
import type en from '../en/spending';

const spending: Strings<typeof en> = {
  thisMonth: 'Dieser Monat',
  thisMonthAmount: 'Dieser Monat: {{amount}}',
  noCharges: 'Keine Abbuchungen diesen Monat',
  nothingMore: 'Diesen Monat ist nichts mehr zu zahlen',
  stillToCome: 'Noch {{amount}} zu zahlen',
  activeThisMonth: 'Aktive Abos diesen Monat',
  trend: 'Ausgabentrend',
  showThisMonth: 'Diesen Monat anzeigen',
  showTrend: 'Ausgabentrend anzeigen',
  trendLater: 'Dein Trend erscheint ab dem zweiten Monat',
  newThisMonth: 'Neu diesen Monat',
  sameAsLastMonth: 'Wie im letzten Monat',
  upVsLastMonth: '▲ {{percent}} % gegenüber dem letzten Monat',
  downVsLastMonth: '▼ {{percent}} % gegenüber dem letzten Monat',
  chartSummary_one:
    'Ausgaben über {{count}} Monat, von {{from}} im {{fromMonth}} bis {{to}} im {{toMonth}}',
  chartSummary_other:
    'Ausgaben über {{count}} Monate, von {{from}} im {{fromMonth}} bis {{to}} im {{toMonth}}',
  chartPlain: '{{summary}}.',
  chartNew: '{{summary}}, neu diesen Monat.',
  chartUp: '{{summary}}, {{percent}} % mehr als im letzten Monat.',
  chartDown: '{{summary}}, {{percent}} % weniger als im letzten Monat.',
};
export default spending;
