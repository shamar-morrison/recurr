import type en from '../en/premium';
import type { Strings } from '../types';

const premium: Strings<typeof en> = {
  unlimitedTitle: 'Suscripciones ilimitadas',
  unlimitedShort: 'Suscripciones ilimitadas',
  unlimitedBody:
    'Registra todas tus suscripciones sin límites. Los usuarios gratuitos solo pueden registrar {{limit}}.',
  exportTitle: 'Exporta tus datos',
  exportShort: 'Exportar a CSV y Markdown',
  exportBody: 'Exporta a CSV o Markdown cuando quieras. Mantén tus datos portátiles y respaldados.',
  calendarTitle: 'Exportar al calendario',
  calendarShort: 'Cobros en tu calendario',
  calendarBody: 'Agrega tus próximos cobros a Apple, Google u Outlook Calendar.',
  remindersTitle: 'Recordatorios ilimitados',
  remindersShort: 'Recordatorios ilimitados',
  remindersBody: 'No te pierdas ningún pago. Configura todos los recordatorios que necesites.',
  reportsTitle: 'Informes detallados',
  reportsShort: 'Informes y análisis detallados',
  reportsBody: 'Accede a gráficos, tendencias y análisis para entender cómo gastas.',
  budgetsTitle: 'Presupuestos por categoría',
  budgetsShort: 'Presupuestos por categoría',
  budgetsBody:
    'Define un presupuesto mensual para cada categoría y recibe un aviso antes de pasarte.',
  filesTitle: 'Recibos y archivos',
  filesShort: 'Recibos y archivos',
  filesBody: 'Guarda recibos, facturas y confirmaciones con cada suscripción y cada cobro.',
  signInRequired: 'Debes iniciar sesión',
  signInToUnlock: 'Inicia sesión para desbloquear las funciones Premium.',
  signInToRestore: 'Inicia sesión para restaurar tus compras.',
  configFailed: 'No se pudo cargar la configuración.',
  checkConnection: 'Revisa tu conexión a internet e inténtalo de nuevo.',
  youArePremium: '¡Eres Premium!',
  enjoy: 'Disfruta de acceso ilimitado a todas las funciones',
  goPremium: 'Hazte Premium',
  tagline: 'Aprovecha al máximo el control de tus suscripciones',
  unlockFor: 'Desbloquear Premium • {{price}}',
  restore: 'Restaurar compra',
  signInFirst: 'Inicia sesión primero para desbloquear Premium',
  thanks: 'Gracias por tu compra. ¡Disfruta de acceso ilimitado a todas las funciones!',
  unlocked: 'Lo que desbloqueaste:',
  goHome: 'Ir al inicio',
};
export default premium;
