import type { Strings } from '../types';
import type en from '../en/authErrors';

const authErrors: Strings<typeof en> = {
  title: 'Erreur de connexion',
  minLength_one: 'Contenir au moins {{count}} caractère',
  minLength_other: 'Contenir au moins {{count}} caractères',
  maxLength_one: 'Contenir au maximum {{count}} caractère',
  maxLength_other: 'Contenir au maximum {{count}} caractères',
  lowercase: 'Contenir une lettre minuscule',
  uppercase: 'Contenir une lettre majuscule',
  number: 'Contenir un chiffre',
  special: 'Contenir un caractère spécial',
  passwordMust: 'Votre mot de passe doit :',
  noGoogleAccount: 'Aucun compte Google trouvé. Veuillez réessayer.',
  inProgress: 'Connexion en cours',
  inProgressBody: 'Attendez la fin de la connexion en cours.',
  playServices: 'Les services Google Play ne sont pas disponibles sur cet appareil.',
  googleFailed: 'Impossible de se connecter avec Google. Veuillez réessayer.',
  createTitle: 'Créer un compte ?',
  createBody:
    'Aucun compte ne correspond à cet e-mail et à ce mot de passe. Voulez-vous en créer un maintenant ?',
  createButton: 'Créer un compte',
  existsTitle: 'Compte existant',
  existsBody:
    'Un compte existe déjà pour cet e-mail. Utilisez le bon mot de passe, ou continuez avec Google si c’est ainsi que vous avez créé votre compte.',
  tooMany: 'Trop de tentatives. Patientez un instant, puis réessayez.',
  network: 'Erreur réseau. Vérifiez votre connexion, puis réessayez.',
  emailFailed: 'Impossible de continuer avec l’e-mail. Veuillez réessayer.',
  incorrect: 'E-mail ou mot de passe incorrect.',
};
export default authErrors;
