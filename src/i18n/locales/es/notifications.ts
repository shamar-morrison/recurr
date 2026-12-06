import type en from '../en/notifications';
import type { Strings } from '../types';

const notifications: Strings<typeof en> = {
  remindTomorrow: 'Recordármelo mañana',
  enableForReminders: 'Para recibir recordatorios de pago, activa las notificaciones en Ajustes.',
  today: 'hoy',
  tomorrow: 'mañana',
  inDays_one: 'en {{count}} día',
  inDays_other: 'en {{count}} días',
  trialTitle: '⏳ La prueba gratis de {{name}} termina {{when}}',
  trialBody: 'Te cobrarán {{price}} el {{date}}. Cancela antes si no quieres conservarla.',
  renewalTitle: '📅 Se acerca la renovación de {{name}}',
  renewalBody: 'Tu suscripción a {{name}} se renueva {{when}}, el {{date}}',
  snoozedTitle: '📅 Recordatorio de renovación de {{name}}',
  snoozedBody: 'Recordatorio pospuesto de tu suscripción a {{name}}',
  weekAhead: 'Tu semana',
  weekAheadBody_one: '{{count}} cobro esta semana. Abre Recurr para verlo.',
  weekAheadBody_other: '{{count}} cobros esta semana. Abre Recurr para verlos.',
  digestLine: '{{name}} {{day}} {{price}}',
  digestTrialLine: '{{name}} {{day}} {{price}} (termina la prueba)',
  more: '+{{count}} más',
  thisWeek: 'Esta semana: {{charges}} · {{total}}',
};
export default notifications;
