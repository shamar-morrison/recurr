import type { Strings } from '../types';
import type en from '../en/notifications';

const notifications: Strings<typeof en> = {
  remindTomorrow: 'Lembrar amanhã',
  enableForReminders:
    'Para receber lembretes de pagamento, ative as notificações nas Configurações.',
  today: 'hoje',
  tomorrow: 'amanhã',
  inDays_one: 'em {{count}} dia',
  inDays_other: 'em {{count}} dias',
  trialTitle: '⏳ O teste grátis de {{name}} termina {{when}}',
  trialBody: 'Você pagará {{price}} no dia {{date}}. Cancele antes disso se não quiser manter.',
  renewalTitle: '📅 Renovação de {{name}} chegando',
  renewalBody: 'Sua assinatura de {{name}} renova {{when}}, no dia {{date}}',
  snoozedTitle: '📅 Lembrete de renovação de {{name}}',
  snoozedBody: 'Lembrete adiado da sua assinatura de {{name}}',
  weekAhead: 'Sua semana',
  weekAheadBody_one: '{{count}} cobrança nesta semana. Abra o Recurr para ver.',
  weekAheadBody_other: '{{count}} cobranças nesta semana. Abra o Recurr para ver.',
  digestLine: '{{name}} {{day}} {{price}}',
  digestTrialLine: '{{name}} {{day}} {{price}} (fim do teste)',
  more: '+{{count}}',
  thisWeek: 'Esta semana: {{charges}} · {{total}}',
};
export default notifications;
