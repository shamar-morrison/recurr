import type { Strings } from '../types';
import type en from '../en/priceChange';

const priceChange: Strings<typeof en> = {
  title: 'O preço mudou?',
  whenTitle: 'Quando mudou?',
  save: 'Salvar mudança de preço',
  saveFix: 'Corrigir pagamentos anteriores',
  changed: 'O preço mudou',
  changedHint:
    'Os pagamentos anteriores continuam em {{old}}. {{new}} vale a partir da data que você escolher.',
  fix: 'Corrigir um erro',
  fixSince:
    '{{old}} estava errado. Os pagamentos desde {{date}} passam para {{new}}. Os preços registrados antes são mantidos.',
  fixAll: '{{old}} estava errado. Todos os pagamentos anteriores passam para {{new}}.',
  fromNext: 'A partir da próxima cobrança',
  fromEarlier: 'A partir de uma data anterior',
  between: 'Entre {{from}} e {{to}}',
  currencyChanged: 'A moeda mudou',
  since: 'Desde {{date}}',
  undoLast: 'Desfazer a última mudança de preço',
};
export default priceChange;
