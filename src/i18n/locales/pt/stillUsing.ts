import type { Strings } from '../types';
import type en from '../en/stillUsing';

const stillUsing: Strings<typeof en> = {
  title: 'Ainda usa {{name}}?',
  count: '1 de {{total}}',
  trialEnds: 'O teste grátis termina em {{day}}; depois, {{price}}',
  renewalQuarterly: 'Renovação trimestral em {{day}} · {{price}}',
  renewalSemiannual: 'Renovação semestral em {{day}} · {{price}}',
  renewalYearly: 'Renovação anual em {{day}} · {{price}}',
  nextCharge: 'Próxima cobrança em {{day}} · {{price}}',
  later: 'Mais tarde',
  no: 'Não uso mais',
  keep: 'Sim, vou manter',
};
export default stillUsing;
