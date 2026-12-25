import type { Strings } from '../types';
import type en from '../en/duplicates';

const duplicates: Strings<typeof en> = {
  groupTitle: 'Possível duplicata: {{name}} ×{{n}}',
  more: ' · mais {{n}}',
  groupBody:
    'Se uma foi adicionada por engano, exclua-a. O histórico de pagamentos dela também será excluído.',
  keepAll: 'Manter todas',
  keepBoth: 'Manter as duas',
  review: 'Revisar',
  trackMany: 'Você já acompanha {{count}} assinaturas de {{service}}.',
  identical: 'Parece idêntica a {{service}}, que você já acompanha.',
  alreadyTrack: 'Você já acompanha {{service}} · {{price}} {{cycle}}.',
  trackedUntil: 'Você acompanhou {{service}} até {{date}}. Quer assinar de novo?',
  tracked: 'Você já acompanhou {{service}}. Quer assinar de novo?',
  viewA11y: 'Ver {{service}}',
  view: 'Ver',
};
export default duplicates;
