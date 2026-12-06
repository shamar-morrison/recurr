import type { Strings } from '../types';
import type en from '../en/common';

const common: Strings<typeof en> = {
  back: 'Atrás',
  cancel: 'Cancelar',
  clear: 'Borrar',
  loading: 'Cargando…',
  close: 'Cerrar',
  delete: 'Eliminar',
  done: 'Listo',
  edit: 'Editar',
  error: 'Error',
  notSignedIn: 'No has iniciado sesión',
  ok: 'Aceptar',
  remove: 'Quitar',
  retry: 'Reintentar',
  save: 'Guardar',
  saving: 'Guardando…',
  optional: 'Opcional',
  select: 'Seleccionar...',
  trialBadge: 'PRUEBA',
  premiumBadge: 'PREMIUM',
  undo: 'Deshacer',
  unknownError: 'Error desconocido',
  sharingUnavailable: 'No se puede compartir en este dispositivo',
  tryAgain: 'Intentar de nuevo',
};
export default common;
