import type { Strings } from '../types';
import type en from '../en/auth';

const auth: Strings<typeof en> = {
  missingTitle: 'Angaben fehlen',
  missingBody: 'Gib deine E-Mail-Adresse und dein Passwort ein, um fortzufahren.',
  invalidEmailTitle: 'Ungültige E-Mail-Adresse',
  invalidEmailBody: 'Bitte gib eine gültige E-Mail-Adresse ein.',
  welcome: 'Willkommen bei Recurr',
  subtitle: 'Melde dich an, damit deine Abos auf allen Geräten synchron bleiben.',
  email: 'E-Mail',
  password: 'Passwort',
  hidePassword: 'Passwort verbergen',
  showPassword: 'Passwort anzeigen',
  continueEmail: 'Weiter mit E-Mail',
  continueGoogle: 'Weiter mit Google',
  agreeStart: 'Wenn du fortfährst, akzeptierst du unsere',
  terms: 'Nutzungsbedingungen',
  and: 'und unsere',
  privacy: 'Datenschutzerklärung',
  agreeEnd: '.',
  or: 'oder',
};
export default auth;
