import type en from '../en/errors';
import type { Strings } from '../types';

const errors: Strings<typeof en> = {
  oops: 'Ups',
  somethingWrong: 'Algo salió mal. Inténtalo de nuevo.',
  reset: 'Reiniciar',
  notFound: 'No encontrado',
  notFoundTitle: 'No encontramos esa pantalla.',
  notFoundHint: 'Si llegaste desde un enlace, puede que esté desactualizado.',
  backToSubscriptions: 'Volver a suscripciones',
};
export default errors;
