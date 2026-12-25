import type { Strings } from '../types';
import type en from '../en/files';

const files: Strings<typeof en> = {
  couldntOpen: 'Impossible d’ouvrir le fichier',
  checkConnection: 'Vérifiez votre connexion, puis réessayez.',
  deleteTitle: 'Supprimer ce fichier ?',
  deleteBody: '{{name}} sera retiré de Recurr.',
  chargeOn: 'Prélèvement du {{date}}',
  addedOn: 'Ajouté le {{date}}',
  loadFailed: 'Impossible de charger vos fichiers. Touchez pour réessayer.',
  noReceiptYet: 'Pas encore de reçu pour ce prélèvement.',
  emptyHint: 'Conservez reçus, factures et confirmations avec cet abonnement.',
  openA11y: 'Ouvrir {{name}}',
  deleteA11y: 'Supprimer {{name}}',
  opening: 'Ouverture…',
  addReceipt: 'Ajouter un reçu',
  addFile: 'Ajouter un fichier',
  takePhoto: 'Prendre une photo',
  choosePhoto: 'Choisir une photo',
  choosePdf: 'Choisir un PDF',
  photoFailed: 'Impossible de charger la photo. Touchez pour réessayer.',
  stillSavingTitle: 'Cet abonnement est encore en cours d’enregistrement',
  stillSavingBody:
    'Vous pourrez ajouter des fichiers une fois qu’il sera synchronisé. Vérifiez votre connexion, puis réessayez.',
  notLoaded: 'Vos fichiers ne sont pas encore chargés',
  fullTitle: 'Plus de place pour d’autres fichiers',
  fullBody:
    'Vous pouvez conserver jusqu’à {{count}} fichiers par abonnement. Supprimez-en un pour en ajouter un autre.',
  cameraOff: 'L’accès à l’appareil photo est désactivé',
  couldntAdd: 'Impossible d’ajouter ce fichier',
  uploadFailed: 'Échec de l’envoi',
  couldntDelete: 'Impossible de supprimer le fichier',
  receiptName: 'Reçu {{date}}',
  documentName: 'Document.pdf',
  pdfTooLarge: 'Ce PDF dépasse {{mb}} Mo. Choisissez un fichier plus petit.',
  allowCamera: 'Autorisez Recurr à utiliser l’appareil photo pour photographier un reçu.',
  photoUnreadable: 'Cette photo n’a pas pu être lue. Essayez-en une autre.',
  photoTooLarge: 'Cette photo est trop volumineuse. Essayez-en une autre.',
  couldntOpenPdf: 'Impossible d’ouvrir le PDF',
  installPdfApp: 'Installez une appli qui ouvre les PDF, puis réessayez.',
  uploading: 'Envoi {{percent}} %',
};
export default files;
