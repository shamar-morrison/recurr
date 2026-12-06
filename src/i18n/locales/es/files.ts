import type en from '../en/files';
import type { Strings } from '../types';

const files: Strings<typeof en> = {
  couldntOpen: 'No se pudo abrir el archivo',
  checkConnection: 'Revisa tu conexión e inténtalo de nuevo.',
  deleteTitle: '¿Eliminar este archivo?',
  deleteBody: '{{name}} se eliminará de Recurr.',
  chargeOn: 'Cobro del {{date}}',
  addedOn: 'Agregado el {{date}}',
  loadFailed: 'No se pudieron cargar tus archivos. Toca para reintentar.',
  noReceiptYet: 'Todavía no hay recibo para este cobro.',
  emptyHint: 'Guarda recibos, facturas y confirmaciones junto a esta suscripción.',
  openA11y: 'Abrir {{name}}',
  deleteA11y: 'Eliminar {{name}}',
  opening: 'Abriendo…',
  addReceipt: 'Agregar un recibo',
  addFile: 'Agregar un archivo',
  takePhoto: 'Tomar foto',
  choosePhoto: 'Elegir foto',
  choosePdf: 'Elegir PDF',
  photoFailed: 'No se pudo cargar la foto. Toca para reintentar.',
  stillSavingTitle: 'Todavía se está guardando esta suscripción',
  stillSavingBody:
    'Podrás agregar archivos cuando se sincronice. Revisa tu conexión e inténtalo de nuevo.',
  notLoaded: 'Tus archivos todavía no se cargaron',
  fullTitle: 'No caben más archivos',
  fullBody:
    'Puedes guardar hasta {{count}} archivos por suscripción. Elimina uno para agregar otro.',
  cameraOff: 'El acceso a la cámara está desactivado',
  couldntAdd: 'No se pudo agregar ese archivo',
  uploadFailed: 'No se pudo subir',
  couldntDelete: 'No se pudo eliminar el archivo',
  receiptName: 'Recibo {{date}}',
  documentName: 'Documento.pdf',
  pdfTooLarge: 'Ese PDF pesa más de {{mb}} MB. Elige un archivo más pequeño.',
  allowCamera: 'Permite que Recurr use la cámara para fotografiar un recibo.',
  photoUnreadable: 'No se pudo leer esa foto. Prueba con otra.',
  photoTooLarge: 'Esa foto es demasiado grande. Prueba con otra.',
  couldntOpenPdf: 'No se pudo abrir el PDF',
  installPdfApp: 'Instala una app que abra archivos PDF e inténtalo de nuevo.',
  uploading: 'Subiendo {{percent}} %',
};
export default files;
