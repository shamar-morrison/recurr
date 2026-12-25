import type { Strings } from '../types';
import type en from '../en/digest';

const digest: Strings<typeof en> = {
  notChanged: 'A configuração do resumo semanal não foi alterada. Tente de novo.',
  notificationsOff: 'As notificações estão desativadas',
  allowNotifications: 'Permita as notificações do Recurr para receber um resumo semanal.',
  cantArrive: 'Seu resumo semanal só chegará quando as notificações do Recurr forem permitidas.',
  turnOn: 'Ativar notificações',
  hint: 'Uma notificação com as cobranças da semana. Semanas sem cobranças são puladas.',
  day: 'DIA',
  time: 'HORÁRIO',
  change: 'Alterar',
  windowNote:
    'Antes do meio-dia, o resumo cobre aquele dia e os seis seguintes. Mais tarde, cobre os sete dias seguintes.',
  next: 'Próximo resumo: {{day}} às {{time}}',
  skipped: 'Não há cobranças nessa semana, então o resumo será pulado.',
};
export default digest;
