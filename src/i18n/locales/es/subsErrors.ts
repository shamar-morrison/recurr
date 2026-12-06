import type en from '../en/subsErrors';
import type { Strings } from '../types';

const subsErrors: Strings<typeof en> = {
  invalidCache: 'Caché de suscripciones no válida.',
  damagedCache: 'No se puede reemplazar una suscripción dañada en la caché.',
  signInFirst: 'Primero inicia sesión.',
  verifyLocal: 'No se pudieron verificar las suscripciones locales.',
  sameAccount: 'Inicia sesión en la misma cuenta.',
  chargeGone: 'Este cobro ya no está en el calendario.',
  gone: 'La suscripción ya no existe.',
  syncFirst: 'Sincroniza los cambios de la suscripción antes de registrar este pago.',
  identityConflict: 'Conflicto de identidad de la suscripción.',
  deleted: 'Esta suscripción se eliminó.',
  connectToVerify: 'Conéctate para comprobar este cambio de calendario con el historial de pagos.',
  reminderChanged: 'Cambió la configuración del recordatorio.',
  scheduleConflict: 'El calendario entra en conflicto con el cobro registrado el {{date}}.',
};
export default subsErrors;
