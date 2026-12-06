import type en from '../en/stillUsing';
import type { Strings } from '../types';

const stillUsing: Strings<typeof en> = {
  title: '¿Sigues usando {{name}}?',
  count: '1 de {{total}}',
  trialEnds: 'La prueba gratis termina el {{day}}; después, {{price}}',
  renewalQuarterly: 'Renovación trimestral el {{day}} · {{price}}',
  renewalSemiannual: 'Renovación semestral el {{day}} · {{price}}',
  renewalYearly: 'Renovación anual el {{day}} · {{price}}',
  nextCharge: 'Próximo cobro el {{day}} · {{price}}',
  later: 'Más tarde',
  no: 'Ya no',
  keep: 'Sí, la mantengo',
};
export default stillUsing;
