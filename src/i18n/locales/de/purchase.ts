import type { Strings } from '../types';
import type en from '../en/purchase';

const purchase: Strings<typeof en> = {
  authError: 'Authentifizierungsfehler',
  signInAgain: 'Bitte melde dich erneut an.',
  completeTitle: 'Kauf abgeschlossen',
  completeBody:
    'Dein Premium-Zugriff ist aktiv! Beim Abschließen der Transaktion gab es ein kleines Problem. Wenn etwas nicht funktioniert, wende dich mit deinen Kaufdaten an den Support.',
  error: 'Fehler beim Kauf',
  validationFailed: 'Der Kauf konnte nicht überprüft werden.',
  processFailed: 'Der Kauf konnte nicht verarbeitet werden.',
  alreadyTitle: 'Bereits gekauft',
  alreadyBody: 'Du hast Premium bereits. Versuche, deinen Kauf wiederherzustellen.',
  failed: 'Kauf fehlgeschlagen',
  failedBody: 'Der Kauf ist fehlgeschlagen. Bitte versuche es noch einmal.',
  notAvailable: 'Nicht verfügbar',
  androidOnly: 'Käufe sind nur unter Android möglich.',
  restoreAndroidOnly: 'Wiederherstellen ist nur unter Android möglich.',
  noneFound: 'Keine Käufe gefunden',
  noneFoundBody: 'Für dieses Konto wurde kein früherer Premium-Kauf gefunden.',
  noValid: 'Keine gültigen Käufe',
  noValidBody: 'Es wurde kein gültiger Kauf zum Wiederherstellen gefunden.',
  restoreCompleteTitle: 'Kauf wiederhergestellt',
  restoreCompleteBody:
    'Dein Premium-Zugriff wurde wiederhergestellt! Beim Abschließen gab es ein kleines Problem. Wenn etwas nicht funktioniert, wende dich an den Support.',
  restoreFailed: 'Wiederherstellen fehlgeschlagen',
  restoreFailedBody:
    'Deine Käufe konnten nicht wiederhergestellt werden. Bitte versuche es noch einmal.',
  couldNotValidate: 'Dein Kauf konnte nicht überprüft werden.',
  productUnavailable: 'Dieses Produkt ist nicht verfügbar',
  authFailed: 'Die Authentifizierung ist fehlgeschlagen. Bitte melde dich erneut an.',
  notAuthorized: 'Keine Berechtigung, diesen Kauf zu überprüfen.',
  serverFailed: 'Die Überprüfung auf dem Server ist fehlgeschlagen: {{status}}',
  badResponse: 'Ungültige Antwort vom Server.',
  timeout: 'Zeitüberschreitung. Bitte prüfe deine Verbindung und versuche es noch einmal.',
  validateContact: 'Der Kauf konnte nicht überprüft werden. Bitte wende dich an den Support.',
};
export default purchase;
