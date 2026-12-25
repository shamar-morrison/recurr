import type { Strings } from '../types';
import type en from '../en/purchase';

const purchase: Strings<typeof en> = {
  authError: 'Erreur d’authentification',
  signInAgain: 'Veuillez vous reconnecter.',
  completeTitle: 'Achat terminé',
  completeBody:
    'Votre accès Premium est actif ! Un léger problème est survenu lors de la finalisation de la transaction. En cas de souci, contactez l’assistance avec les détails de votre achat.',
  error: 'Erreur d’achat',
  validationFailed: 'La validation de l’achat a échoué.',
  processFailed: 'Impossible de traiter l’achat.',
  alreadyTitle: 'Déjà acheté',
  alreadyBody: 'Vous possédez déjà Premium. Essayez de restaurer votre achat.',
  failed: 'Échec de l’achat',
  failedBody: 'L’achat a échoué. Veuillez réessayer.',
  notAvailable: 'Non disponible',
  androidOnly: 'Les achats sont disponibles uniquement sur Android.',
  restoreAndroidOnly: 'La restauration est disponible uniquement sur Android.',
  noneFound: 'Aucun achat trouvé',
  noneFoundBody: 'Aucun achat Premium précédent n’a été trouvé pour ce compte.',
  noValid: 'Aucun achat valide',
  noValidBody: 'Aucun achat valide à restaurer n’a été trouvé.',
  restoreCompleteTitle: 'Achat restauré',
  restoreCompleteBody:
    'Votre accès Premium a été restauré ! Un léger problème est survenu lors de la finalisation. En cas de souci, contactez l’assistance.',
  restoreFailed: 'Échec de la restauration',
  restoreFailedBody: 'Impossible de restaurer vos achats. Veuillez réessayer.',
  couldNotValidate: 'Impossible de valider votre achat.',
  productUnavailable: 'Ce produit n’est pas disponible',
  authFailed: 'L’authentification a échoué. Veuillez vous reconnecter.',
  notAuthorized: 'Non autorisé à valider cet achat.',
  serverFailed: 'Échec de la validation sur le serveur : {{status}}',
  badResponse: 'Réponse du serveur non valide.',
  timeout: 'Délai dépassé. Vérifiez votre connexion, puis réessayez.',
  validateContact: 'Impossible de valider l’achat. Contactez l’assistance.',
};
export default purchase;
