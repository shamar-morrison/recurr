import type en from '../en/purchase';
import type { Strings } from '../types';

const purchase: Strings<typeof en> = {
  authError: 'Error de autenticación',
  signInAgain: 'Vuelve a iniciar sesión.',
  completeTitle: 'Compra completada',
  completeBody:
    '¡Tu acceso Premium está activo! Hubo un pequeño problema al finalizar la transacción. Si notas algún problema, contacta con soporte y comparte los datos de tu compra.',
  error: 'Error en la compra',
  validationFailed: 'No se pudo validar la compra.',
  processFailed: 'No se pudo procesar la compra.',
  alreadyTitle: 'Ya la compraste',
  alreadyBody: 'Ya tienes Premium. Prueba a restaurar tu compra.',
  failed: 'La compra falló',
  failedBody: 'La compra falló. Inténtalo de nuevo.',
  notAvailable: 'No disponible',
  androidOnly: 'Las compras solo están disponibles en Android.',
  restoreAndroidOnly: 'Restaurar solo está disponible en Android.',
  noneFound: 'No se encontraron compras',
  noneFoundBody: 'No se encontró ninguna compra Premium anterior en esta cuenta.',
  noValid: 'No hay compras válidas',
  noValidBody: 'No se encontró una compra válida para restaurar.',
  restoreCompleteTitle: 'Restauración completada',
  restoreCompleteBody:
    '¡Se restauró tu acceso Premium! Hubo un pequeño problema al finalizar. Si notas algún problema, contacta con soporte.',
  restoreFailed: 'No se pudo restaurar',
  restoreFailedBody: 'No se pudieron restaurar las compras. Inténtalo de nuevo.',
  couldNotValidate: 'No se pudo validar tu compra.',
  productUnavailable: 'Este producto no está disponible',
  authFailed: 'Falló la autenticación. Vuelve a iniciar sesión.',
  notAuthorized: 'No tienes autorización para validar esta compra.',
  serverFailed: 'Falló la validación del servidor: {{status}}',
  badResponse: 'Respuesta del servidor no válida.',
  timeout: 'Se agotó el tiempo de espera. Revisa tu conexión e inténtalo de nuevo.',
  validateContact: 'No se pudo validar la compra. Contacta con soporte.',
};
export default purchase;
