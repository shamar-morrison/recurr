import type { Strings } from '../types';
import type en from '../en/common';

const common: Strings<typeof en> = {
  back: 'Retour',
  cancel: 'Annuler',
  clear: 'Effacer',
  loading: 'Chargement…',
  close: 'Fermer',
  colorN: 'Couleur {{n}}',
  continue: 'Continuer',
  create: 'Créer',
  createOne: 'En créer une',
  delete: 'Supprimer',
  done: 'OK',
  edit: 'Modifier',
  error: 'Erreur',
  notSignedIn: 'Aucun compte connecté',
  notNow: 'Pas maintenant',
  openSettings: 'Ouvrir les paramètres',
  pleaseTryAgain: 'Veuillez réessayer.',
  ok: 'OK',
  remove: 'Retirer',
  retry: 'Réessayer',
  save: 'Enregistrer',
  saving: 'Enregistrement…',
  optional: 'Facultatif',
  search: 'Rechercher...',
  select: 'Sélectionner...',
  trialBadge: 'ESSAI',
  premiumBadge: 'PREMIUM',
  // Not "Annuler": it sits beside Cancel in the undo-price dialog.
  undo: 'Rétablir',
  unknownError: 'Erreur inconnue',
  sharingUnavailable: 'Le partage n’est pas disponible sur cet appareil',
  tryAgain: 'Réessayer',
  shortDate: '{{day}} {{month}} {{year}}',
};
export default common;
