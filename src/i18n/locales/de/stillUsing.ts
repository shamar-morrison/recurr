import type { Strings } from '../types';
import type en from '../en/stillUsing';

const stillUsing: Strings<typeof en> = {
  title: 'Nutzt du {{name}} noch?',
  count: '1 von {{total}}',
  trialEnds: 'Kostenlose Testphase endet am {{day}}, danach {{price}}',
  renewalQuarterly: 'Vierteljährliche Verlängerung am {{day}} · {{price}}',
  renewalSemiannual: 'Halbjährliche Verlängerung am {{day}} · {{price}}',
  renewalYearly: 'Jährliche Verlängerung am {{day}} · {{price}}',
  nextCharge: 'Nächste Abbuchung am {{day}} · {{price}}',
  later: 'Später',
  no: 'Nicht mehr',
  keep: 'Ja, behalten',
};
export default stillUsing;
