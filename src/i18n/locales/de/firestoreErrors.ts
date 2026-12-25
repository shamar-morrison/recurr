import type { Strings } from '../types';
import type en from '../en/firestoreErrors';

const firestoreErrors: Strings<typeof en> = {
  permission: 'Du hast keine Berechtigung für diese Aktion',
  network: 'Netzwerkfehler. Bitte prüfe deine Verbindung',
  notFound: 'Das angeforderte Element wurde nicht gefunden',
  timeout: 'Zeitüberschreitung. Bitte versuche es noch einmal',
  tooMany: 'Zu viele Anfragen. Bitte warte einen Moment',
  unableToSave: 'Speichern nicht möglich. Bitte versuche es noch einmal',
  signIn: 'Bitte melde dich an, um fortzufahren',
  generic: 'Etwas ist schiefgelaufen. Bitte versuche es noch einmal',
  unexpected: 'Ein unerwarteter Fehler ist aufgetreten',
};
export default firestoreErrors;
