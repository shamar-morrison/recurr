import type en from '../en/firestoreErrors';
import type { Strings } from '../types';

const firestoreErrors: Strings<typeof en> = {
  permission: 'No tienes permiso para realizar esta acción',
  network: 'Error de red. Revisa tu conexión',
  notFound: 'No se encontró el elemento solicitado',
  timeout: 'Se agotó el tiempo de espera. Inténtalo de nuevo',
  tooMany: 'Demasiadas solicitudes. Espera un momento',
  unableToSave: 'No se pudo guardar. Inténtalo de nuevo',
  signIn: 'Inicia sesión para continuar',
  generic: 'Algo salió mal. Inténtalo de nuevo',
  unexpected: 'Ocurrió un error inesperado',
};
export default firestoreErrors;
