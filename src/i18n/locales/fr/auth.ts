import type { Strings } from '../types';
import type en from '../en/auth';

const auth: Strings<typeof en> = {
  missingTitle: 'Informations manquantes',
  missingBody: 'Saisissez votre e-mail et votre mot de passe pour continuer.',
  invalidEmailTitle: 'E-mail non valide',
  invalidEmailBody: 'Saisissez une adresse e-mail valide.',
  welcome: 'Bienvenue sur Recurr',
  subtitle: 'Connectez-vous pour synchroniser vos abonnements sur tous vos appareils.',
  email: 'E-mail',
  password: 'Mot de passe',
  hidePassword: 'Masquer le mot de passe',
  showPassword: 'Afficher le mot de passe',
  continueEmail: 'Continuer avec un e-mail',
  continueGoogle: 'Continuer avec Google',
  agreeStart: 'En continuant, vous acceptez nos',
  terms: 'Conditions d’utilisation',
  and: 'et notre',
  privacy: 'Politique de confidentialité',
  agreeEnd: '.',
  or: 'ou',
};
export default auth;
