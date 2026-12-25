import type { Strings } from '../types';
import type en from '../en/spending';

const spending: Strings<typeof en> = {
  thisMonth: 'Ce mois-ci',
  thisMonthAmount: 'Ce mois-ci : {{amount}}',
  noCharges: 'Aucun prélèvement ce mois-ci',
  nothingMore: 'Plus rien à payer ce mois-ci',
  stillToCome: '{{amount}} restant à payer',
  activeThisMonth: 'Abonnements actifs ce mois-ci',
  trend: 'Tendance des dépenses',
  showThisMonth: 'Afficher ce mois-ci',
  showTrend: 'Afficher la tendance des dépenses',
  trendLater: 'Votre tendance apparaîtra à partir du deuxième mois',
  newThisMonth: 'Nouveau ce mois-ci',
  sameAsLastMonth: 'Identique au mois dernier',
  upVsLastMonth: '▲ {{percent}} % par rapport au mois dernier',
  downVsLastMonth: '▼ {{percent}} % par rapport au mois dernier',
  chartSummary_one:
    'Dépenses sur {{count}} mois, de {{from}} en {{fromMonth}} à {{to}} en {{toMonth}}',
  chartSummary_other:
    'Dépenses sur {{count}} mois, de {{from}} en {{fromMonth}} à {{to}} en {{toMonth}}',
  chartPlain: '{{summary}}.',
  chartNew: '{{summary}}, nouveau ce mois-ci.',
  chartUp: '{{summary}}, en hausse de {{percent}} % par rapport au mois dernier.',
  chartDown: '{{summary}}, en baisse de {{percent}} % par rapport au mois dernier.',
};
export default spending;
