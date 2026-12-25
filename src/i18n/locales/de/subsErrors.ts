import type { Strings } from '../types';
import type en from '../en/subsErrors';

const subsErrors: Strings<typeof en> = {
  invalidCache: 'Ungültiger Abo-Cache.',
  damagedCache: 'Ein beschädigtes Abo im Cache kann nicht ersetzt werden.',
  signInFirst: 'Melde dich zuerst an.',
  verifyLocal: 'Lokale Abos konnten nicht überprüft werden.',
  sameAccount: 'Melde dich mit demselben Konto an.',
  chargeGone: 'Diese Abbuchung ist nicht mehr eingeplant.',
  gone: 'Das Abo gibt es nicht mehr.',
  syncFirst: 'Synchronisiere die Änderungen am Abo, bevor du diese Zahlung erfasst.',
  identityConflict: 'Identitätskonflikt beim Abo.',
  deleted: 'Dieses Abo wurde gelöscht.',
  connectToVerify:
    'Stelle eine Verbindung her, um diese Terminänderung mit dem Zahlungsverlauf abzugleichen.',
  reminderChanged: 'Die Einstellungen der Erinnerung haben sich geändert.',
  scheduleConflict: 'Der Zeitplan passt nicht zur erfassten Abbuchung vom {{date}}.',
};
export default subsErrors;
