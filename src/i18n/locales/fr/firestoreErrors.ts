import type { Strings } from '../types';
import type en from '../en/firestoreErrors';

const firestoreErrors: Strings<typeof en> = {
  permission: 'Vous n’avez pas l’autorisation d’effectuer cette action',
  network: 'Erreur réseau. Vérifiez votre connexion',
  notFound: 'L’élément demandé est introuvable',
  timeout: 'Délai dépassé. Veuillez réessayer',
  tooMany: 'Trop de demandes. Patientez un instant',
  unableToSave: 'Enregistrement impossible. Veuillez réessayer',
  signIn: 'Connectez-vous pour continuer',
  generic: 'Un problème est survenu. Veuillez réessayer',
  unexpected: 'Une erreur inattendue s’est produite',
};
export default firestoreErrors;
