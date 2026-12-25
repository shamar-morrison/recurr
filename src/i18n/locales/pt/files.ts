import type { Strings } from '../types';
import type en from '../en/files';

const files: Strings<typeof en> = {
  couldntOpen: 'Não foi possível abrir o arquivo',
  checkConnection: 'Verifique sua conexão e tente de novo.',
  deleteTitle: 'Excluir este arquivo?',
  deleteBody: '{{name}} será removido do Recurr.',
  chargeOn: 'Cobrança de {{date}}',
  addedOn: 'Adicionado em {{date}}',
  loadFailed: 'Não foi possível carregar seus arquivos. Toque para tentar de novo.',
  noReceiptYet: 'Ainda não há recibo para esta cobrança.',
  emptyHint: 'Guarde recibos, faturas e confirmações junto com esta assinatura.',
  openA11y: 'Abrir {{name}}',
  deleteA11y: 'Excluir {{name}}',
  opening: 'Abrindo…',
  addReceipt: 'Adicionar um recibo',
  addFile: 'Adicionar um arquivo',
  takePhoto: 'Tirar foto',
  choosePhoto: 'Escolher foto',
  choosePdf: 'Escolher PDF',
  photoFailed: 'Não foi possível carregar a foto. Toque para tentar de novo.',
  stillSavingTitle: 'Esta assinatura ainda está sendo salva',
  stillSavingBody:
    'Você poderá adicionar arquivos quando ela for sincronizada. Verifique sua conexão e tente de novo.',
  notLoaded: 'Seus arquivos ainda não foram carregados',
  fullTitle: 'Não há espaço para mais arquivos',
  fullBody:
    'Você pode guardar até {{count}} arquivos por assinatura. Exclua um para adicionar outro.',
  cameraOff: 'O acesso à câmera está desativado',
  couldntAdd: 'Não foi possível adicionar esse arquivo',
  uploadFailed: 'Falha no envio',
  couldntDelete: 'Não foi possível excluir o arquivo',
  receiptName: 'Recibo {{date}}',
  documentName: 'Documento.pdf',
  pdfTooLarge: 'Esse PDF tem mais de {{mb}} MB. Escolha um arquivo menor.',
  allowCamera: 'Permita que o Recurr use a câmera para tirar foto de um recibo.',
  photoUnreadable: 'Não foi possível ler essa foto. Tente outra.',
  photoTooLarge: 'Essa foto é grande demais. Tente outra.',
  couldntOpenPdf: 'Não foi possível abrir o PDF',
  installPdfApp: 'Instale um app que abra PDFs e tente de novo.',
  uploading: 'Enviando {{percent}}%',
};
export default files;
