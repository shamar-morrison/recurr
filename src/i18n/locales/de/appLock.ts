import type { Strings } from '../types';
import type en from '../en/appLock';

const appLock: Strings<typeof en> = {
  methodPasscode: 'Gerätecode',
  methodFace: 'Gesichtserkennung',
  methodFingerprint: 'Fingerabdruck',
  noPasscode: 'Kein Gerätecode festgelegt',
  setPasscode: 'Lege in den Geräteeinstellungen einen Code fest, um die App-Sperre zu nutzen.',
  tooMany: 'Zu viele Versuche',
  unlockDevice: 'Entsperre dein Gerät und versuche es dann noch einmal.',
  couldNotVerify: 'Überprüfung fehlgeschlagen',
  couldNotSave: 'Speichern fehlgeschlagen',
  notChanged: 'Die App-Sperre wurde nicht geändert. Bitte versuche es noch einmal.',
  requirePasscode: 'Code verlangen',
  requireMethod: '{{method}} verlangen',
  hint: 'Entsperre Recurr beim Öffnen. Dein Gerätecode funktioniert auch.',
  requireUnlock: 'ENTSPERREN VERLANGEN',
  graceHint: 'Wie lange Recurr im Hintergrund bleiben kann, bevor du es entsperren musst.',
  immediately: 'Sofort',
  afterMinutes_one: 'Nach {{count}} Minute',
  afterMinutes_other: 'Nach {{count}} Minuten',
  locked: 'Recurr ist gesperrt',
  useMethod: 'Entsperre mit {{method}}, um deine Abos zu sehen.',
  unlock: 'Entsperren',
  unlockWith: 'Mit {{method}} entsperren',
  unlockRecurr: 'Recurr entsperren',
  turnedOff: 'App-Sperre deaktiviert',
  turnedOffBody:
    'Auf diesem Gerät sind kein Code und keine biometrischen Daten mehr eingerichtet, deshalb wurde die App-Sperre deaktiviert. Lege in den Geräteeinstellungen einen Code fest, um sie wieder zu nutzen.',
  tooManyMessage: 'Zu viele Versuche. Entsperre dein Gerät und versuche es dann noch einmal.',
  turnOn: 'App-Sperre aktivieren',
  turnOff: 'App-Sperre deaktivieren',
};
export default appLock;
