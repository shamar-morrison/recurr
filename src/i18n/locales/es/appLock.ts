import type en from '../en/appLock';
import type { Strings } from '../types';

const appLock: Strings<typeof en> = {
  methodPasscode: 'Código',
  methodFace: 'Desbloqueo facial',
  methodFingerprint: 'Huella digital',
  noPasscode: 'No hay código configurado',
  setPasscode: 'Configura un código en los ajustes del dispositivo para usar el bloqueo.',
  tooMany: 'Demasiados intentos',
  unlockDevice: 'Desbloquea tu dispositivo e inténtalo de nuevo.',
  couldNotVerify: 'No se pudo verificar',
  couldNotSave: 'No se pudo guardar',
  notChanged: 'El bloqueo de la app no cambió. Inténtalo de nuevo.',
  requirePasscode: 'Pedir código',
  requireMethod: 'Pedir {{method}}',
  hint: 'Desbloquea Recurr al abrirla. También sirve el código del dispositivo.',
  requireUnlock: 'PEDIR DESBLOQUEO',
  graceHint: 'Cuánto tiempo puede estar Recurr en segundo plano antes de pedir el desbloqueo.',
  immediately: 'De inmediato',
  afterMinutes_one: 'Después de {{count}} minuto',
  afterMinutes_other: 'Después de {{count}} minutos',
  locked: 'Recurr está bloqueada',
  useMethod: 'Usa {{method}} para ver tus suscripciones.',
  unlock: 'Desbloquear',
  unlockWith: 'Desbloquear con {{method}}',
  unlockRecurr: 'Desbloquear Recurr',
  turnedOff: 'Bloqueo de la app desactivado',
  turnedOffBody:
    'Este dispositivo ya no tiene código ni biometría, así que se desactivó el bloqueo. Configura un código en los ajustes del dispositivo para volver a usarlo.',
  tooManyMessage: 'Demasiados intentos. Desbloquea tu dispositivo e inténtalo de nuevo.',
  turnOn: 'Activar el bloqueo',
  turnOff: 'Desactivar el bloqueo',
};
export default appLock;
