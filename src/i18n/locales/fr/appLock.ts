import type { Strings } from '../types';
import type en from '../en/appLock';

const appLock: Strings<typeof en> = {
  // Named only inside sentences, so each carries its article.
  methodPasscode: 'le code de l’appareil',
  methodFace: 'la reconnaissance faciale',
  methodFingerprint: 'l’empreinte digitale',
  noPasscode: 'Aucun code défini',
  setPasscode:
    'Définissez un code dans les paramètres de l’appareil pour utiliser le verrouillage de l’appli.',
  tooMany: 'Trop de tentatives',
  unlockDevice: 'Déverrouillez votre appareil, puis réessayez.',
  couldNotVerify: 'Vérification impossible',
  couldNotSave: 'Enregistrement impossible',
  notChanged: 'Le verrouillage de l’appli n’a pas été modifié. Veuillez réessayer.',
  requirePasscode: 'Exiger le code',
  requireMethod: 'Exiger {{method}}',
  hint: 'Déverrouillez Recurr à l’ouverture. Le code de l’appareil fonctionne aussi.',
  requireUnlock: 'EXIGER LE DÉVERROUILLAGE',
  graceHint:
    'Durée pendant laquelle Recurr peut rester en arrière-plan avant de demander le déverrouillage.',
  immediately: 'Immédiatement',
  afterMinutes_one: 'Après {{count}} minute',
  afterMinutes_other: 'Après {{count}} minutes',
  locked: 'Recurr est verrouillé',
  useMethod: 'Utilisez {{method}} pour voir vos abonnements.',
  unlock: 'Déverrouiller',
  unlockWith: 'Déverrouiller avec {{method}}',
  unlockRecurr: 'Déverrouiller Recurr',
  turnedOff: 'Verrouillage de l’appli désactivé',
  turnedOffBody:
    'Cet appareil n’a plus de code ni de biométrie : le verrouillage de l’appli a donc été désactivé. Définissez un code dans les paramètres de l’appareil pour l’utiliser à nouveau.',
  tooManyMessage: 'Trop de tentatives. Déverrouillez votre appareil, puis réessayez.',
  turnOn: 'Activer le verrouillage de l’appli',
  turnOff: 'Désactiver le verrouillage de l’appli',
};
export default appLock;
