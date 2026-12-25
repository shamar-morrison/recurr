import type { Strings } from '../types';
import type en from '../en/subsErrors';

const subsErrors: Strings<typeof en> = {
  invalidCache: 'Cache des abonnements non valide.',
  damagedCache: 'Impossible de remplacer un abonnement endommagé dans le cache.',
  signInFirst: 'Connectez-vous d’abord.',
  verifyLocal: 'Impossible de vérifier les abonnements locaux.',
  sameAccount: 'Connectez-vous au même compte.',
  chargeGone: 'Ce prélèvement ne figure plus au calendrier.',
  gone: 'L’abonnement n’existe plus.',
  syncFirst: 'Synchronisez les modifications de l’abonnement avant d’enregistrer ce paiement.',
  identityConflict: 'Conflit d’identité de l’abonnement.',
  deleted: 'Cet abonnement a été supprimé.',
  connectToVerify:
    'Connectez-vous à Internet pour vérifier ce changement par rapport à l’historique des paiements.',
  reminderChanged: 'Les réglages du rappel ont changé.',
  scheduleConflict: 'Le calendrier est en conflit avec le prélèvement enregistré le {{date}}.',
};
export default subsErrors;
