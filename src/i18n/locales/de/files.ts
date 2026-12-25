import type { Strings } from '../types';
import type en from '../en/files';

const files: Strings<typeof en> = {
  couldntOpen: 'Datei konnte nicht geöffnet werden',
  checkConnection: 'Prüfe deine Verbindung und versuche es noch einmal.',
  deleteTitle: 'Diese Datei löschen?',
  deleteBody: '{{name}} wird aus Recurr entfernt.',
  chargeOn: 'Abbuchung vom {{date}}',
  addedOn: 'Hinzugefügt am {{date}}',
  loadFailed: 'Deine Dateien konnten nicht geladen werden. Tippe, um es noch einmal zu versuchen.',
  noReceiptYet: 'Noch kein Beleg für diese Abbuchung.',
  emptyHint: 'Bewahre Belege, Rechnungen und Bestätigungen bei diesem Abo auf.',
  openA11y: '{{name}} öffnen',
  deleteA11y: '{{name}} löschen',
  opening: 'Wird geöffnet…',
  addReceipt: 'Beleg hinzufügen',
  addFile: 'Datei hinzufügen',
  takePhoto: 'Foto aufnehmen',
  choosePhoto: 'Foto auswählen',
  choosePdf: 'PDF auswählen',
  photoFailed: 'Das Foto konnte nicht geladen werden. Tippe, um es noch einmal zu versuchen.',
  stillSavingTitle: 'Dieses Abo wird noch gespeichert',
  stillSavingBody:
    'Du kannst Dateien hinzufügen, sobald es synchronisiert ist. Prüfe deine Verbindung und versuche es noch einmal.',
  notLoaded: 'Deine Dateien sind noch nicht geladen',
  fullTitle: 'Kein Platz für weitere Dateien',
  fullBody:
    'Du kannst bis zu {{count}} Dateien pro Abo aufbewahren. Lösche eine, um eine andere hinzuzufügen.',
  cameraOff: 'Der Kamerazugriff ist aus',
  couldntAdd: 'Datei konnte nicht hinzugefügt werden',
  uploadFailed: 'Hochladen fehlgeschlagen',
  couldntDelete: 'Datei konnte nicht gelöscht werden',
  receiptName: 'Beleg {{date}}',
  documentName: 'Dokument.pdf',
  pdfTooLarge: 'Dieses PDF ist größer als {{mb}} MB. Wähle eine kleinere Datei.',
  allowCamera: 'Erlaube Recurr den Kamerazugriff, um einen Beleg zu fotografieren.',
  photoUnreadable: 'Dieses Foto konnte nicht gelesen werden. Versuche es mit einem anderen.',
  photoTooLarge: 'Dieses Foto ist zu groß. Versuche es mit einem anderen.',
  couldntOpenPdf: 'PDF konnte nicht geöffnet werden',
  installPdfApp: 'Installiere eine App, die PDFs öffnet, und versuche es noch einmal.',
  uploading: '{{percent}} % hochgeladen',
};
export default files;
