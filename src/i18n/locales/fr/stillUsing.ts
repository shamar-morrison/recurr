import type { Strings } from '../types';
import type en from '../en/stillUsing';

const stillUsing: Strings<typeof en> = {
  title: 'Vous utilisez toujours {{name}} ?',
  count: '1 sur {{total}}',
  trialEnds: 'L’essai gratuit se termine le {{day}}, puis {{price}}',
  renewalQuarterly: 'Renouvellement trimestriel le {{day}} · {{price}}',
  renewalSemiannual: 'Renouvellement semestriel le {{day}} · {{price}}',
  renewalYearly: 'Renouvellement annuel le {{day}} · {{price}}',
  nextCharge: 'Prochain prélèvement le {{day}} · {{price}}',
  later: 'Plus tard',
  no: 'Plus maintenant',
  keep: 'Oui, je le garde',
};
export default stillUsing;
