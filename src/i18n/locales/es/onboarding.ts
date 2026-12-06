import type en from '../en/onboarding';
import type { Strings } from '../types';

const onboarding: Strings<typeof en> = {
  trackTitle: 'Controla cada\nsuscripción',
  trackBody: 'Netflix, Spotify, gimnasio, servicios. Todo en una lista bonita y ordenada.',
  alertsTitle: 'No te pierdas\nninguna renovación',
  alertsBody: 'Recibe un aviso antes de pagar. Te diremos qué vence y cuándo.',
  notificationsTitle: 'No te pierdas\nningún pago',
  notificationsBody:
    'Activa las notificaciones y te recordaremos antes de que se renueve cada suscripción.',
  insightsTitle: 'Descubre en qué\nse va tu dinero',
  insightsBody:
    'Detecta costos que suben y servicios que no usas. Recupera el control de tu gasto mensual.',
  startTitle: '¿Listo para tomar\nel control?',
  startBody: 'Únete a miles de personas que ahorran con Recurr.',
  skip: 'Omitir',
  next: 'Siguiente',
  getStarted: 'Empezar',
  requesting: 'Solicitando…',
  enable: 'Activar notificaciones',
  maybeLater: 'Quizás más tarde',
  demoReminder: 'Recordatorio de pago',
  demoDue: '¡{{name}} vence mañana!',
  demoRenews_one: 'Se renueva en {{count}} día • {{price}}',
  demoRenews_other: 'Se renueva en {{count}} días • {{price}}',
  perMonth: 'al mes',
  smartInsights: 'Estadísticas útiles',
  secureData: 'Datos seguros',
  globalCurrencies: 'Monedas de todo el mundo',
};
export default onboarding;
