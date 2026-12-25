import type { Strings } from '../types';
import type en from '../en/errors';

const errors: Strings<typeof en> = {
  oops: 'Oups',
  somethingWrong: 'Un problème est survenu. Réessayez.',
  reset: 'Réinitialiser',
  notFound: 'Introuvable',
  notFoundTitle: 'Cet écran est introuvable.',
  notFoundHint: 'Si vous êtes arrivé ici depuis un lien, il est peut-être obsolète.',
  backToSubscriptions: 'Retour aux abonnements',
};
export default errors;
