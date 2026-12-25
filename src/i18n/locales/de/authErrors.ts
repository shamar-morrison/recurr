import type { Strings } from '../types';
import type en from '../en/authErrors';

const authErrors: Strings<typeof en> = {
  title: 'Fehler bei der Anmeldung',
  minLength_one: 'Mindestens {{count}} Zeichen lang sein',
  minLength_other: 'Mindestens {{count}} Zeichen lang sein',
  maxLength_one: 'Höchstens {{count}} Zeichen lang sein',
  maxLength_other: 'Höchstens {{count}} Zeichen lang sein',
  lowercase: 'Einen Kleinbuchstaben enthalten',
  uppercase: 'Einen Großbuchstaben enthalten',
  number: 'Eine Zahl enthalten',
  special: 'Ein Sonderzeichen enthalten',
  passwordMust: 'Dein Passwort muss:',
  noGoogleAccount: 'Kein Google-Konto gefunden. Bitte versuche es noch einmal.',
  inProgress: 'Anmeldung läuft',
  inProgressBody: 'Bitte warte, bis die laufende Anmeldung abgeschlossen ist.',
  playServices: 'Die Google Play-Dienste sind auf diesem Gerät nicht verfügbar.',
  googleFailed: 'Die Anmeldung mit Google ist fehlgeschlagen. Bitte versuche es noch einmal.',
  createTitle: 'Konto erstellen?',
  createBody:
    'Zu dieser E-Mail-Adresse und diesem Passwort wurde kein Konto gefunden. Möchtest du jetzt eines erstellen?',
  createButton: 'Konto erstellen',
  existsTitle: 'Konto vorhanden',
  existsBody:
    'Für diese E-Mail-Adresse gibt es bereits ein Konto. Verwende das richtige Passwort oder fahre mit Google fort, wenn du dich ursprünglich so angemeldet hast.',
  tooMany: 'Zu viele Versuche. Bitte warte einen Moment und versuche es dann noch einmal.',
  network: 'Netzwerkfehler. Bitte prüfe deine Verbindung und versuche es noch einmal.',
  emailFailed: 'Die Anmeldung mit E-Mail ist fehlgeschlagen. Bitte versuche es noch einmal.',
  incorrect: 'E-Mail-Adresse oder Passwort ist falsch.',
};
export default authErrors;
