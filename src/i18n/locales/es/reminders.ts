import type en from '../en/reminders';
import type { Strings } from '../types';

const reminders: Strings<typeof en> = {
  removeTitle: 'Quitar recordatorio',
  removeBody: '¿Quitar el recordatorio de cobro de {{name}}?',
  removeFailed: 'No se pudo quitar el recordatorio. Inténtalo de nuevo.',
  clearAllTitle: 'Quitar todos los recordatorios',
  clearAllBody_one: '¿Quitar {{count}} recordatorio de cobro?',
  clearAllBody_other: '¿Quitar los {{count}} recordatorios de cobro?',
  clearAll: 'Quitar todos',
  partialTitle: 'Completado en parte',
  partialBody: 'No se pudieron quitar los recordatorios de: {{names}}. Inténtalo de nuevo.',
  successTitle: 'Listo',
  clearedAll: 'Se quitaron todos los recordatorios.',
  unexpected: 'Ocurrió un error inesperado. Inténtalo de nuevo.',
  snoozeFailed: 'No se pudo posponer el recordatorio. Inténtalo de nuevo.',
  trialEndsFirst: 'La prueba termina antes',
  trialTooSoon:
    'La prueba gratis de {{name}} termina demasiado pronto para posponerlo tanto. Elige menos tiempo para que te avisemos antes del cobro.',
  invalidDate: 'Fecha no válida',
  pickFuture: 'Elige una fecha futura para posponerlo.',
  trialEndsOn:
    'La prueba gratis de {{name}} termina el {{date}}. Elige una fecha anterior para que te avisemos antes del cobro.',
  notFound: 'No se encontró la suscripción. Inténtalo de nuevo.',
  rescheduleFailed: 'No se pudo reprogramar',
  rescheduleFailedBody:
    'No se pudo reprogramar el recordatorio (revisa los permisos de notificaciones). Tu aplazamiento no cambió; inténtalo de nuevo.',
  unsnoozeFailed: 'No se pudo cancelar el aplazamiento. Inténtalo de nuevo.',
  snoozedTo: 'Pospuesto al {{date}}',
  working: 'Procesando…',
  unsnooze: 'Reactivar',
  snooze: 'Posponer',
  emptyTitle: 'No hay recordatorios',
  noneFound: 'No se encontraron recordatorios',
  emptyHint:
    'Agrega recordatorios a tus suscripciones para recibir un aviso antes de que se renueven. Puedes configurarlos al crear o editar una suscripción.',
  noneFoundHint:
    'No hay recordatorios para suscripciones de {{category}}. Prueba con otra categoría.',
  viewSubscriptions: 'Ver suscripciones',
  clearFilter: 'Quitar filtro',
  count_one: '{{count}} recordatorio configurado',
  count_other: '{{count}} recordatorios configurados',
  disabledTitle: 'Las notificaciones están desactivadas',
  disabledBody: 'No recibirás recordatorios de cobro hasta que las vuelvas a activar.',
  enable: 'Toca aquí para activar las notificaciones',
  filterTitle: 'Filtrar por categoría',
  snoozeNamed: 'Posponer {{name}}',
  snoozeReminder: 'Posponer recordatorio',
  trialNoSnooze:
    'Esta prueba gratis termina demasiado pronto para posponerla. Cancélala con el proveedor ahora si no quieres conservarla.',
  trialSnoozeNote:
    'La prueba gratis termina el {{date}}, así que solo se puede posponer hasta entonces.',
  snoozeDays_one: 'Posponer {{count}} día',
  snoozeDays_other: 'Posponer {{count}} días',
  snoozeWeek: 'Posponer 1 semana',
  customDate: 'Elegir fecha…',
  snoozing: 'Posponiendo…',
  snoozeUntil: 'Posponer hasta esta fecha',
};
export default reminders;
