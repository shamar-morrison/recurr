import type en from '../en/priceChange';
import type { Strings } from '../types';

const priceChange: Strings<typeof en> = {
  title: '¿Cambió el precio?',
  whenTitle: '¿Cuándo cambió?',
  save: 'Guardar cambio de precio',
  saveFix: 'Corregir pagos anteriores',
  changed: 'El precio cambió',
  changedHint:
    'Los pagos anteriores se quedan en {{old}}. {{new}} se aplica desde la fecha que elijas.',
  fix: 'Corregir un error',
  fixSince:
    '{{old}} estaba mal. Los pagos desde el {{date}} pasan a {{new}}. Se conservan los precios registrados antes.',
  fixAll: '{{old}} estaba mal. Todos los pagos anteriores pasan a {{new}}.',
  fromNext: 'Desde el próximo cobro',
  fromEarlier: 'Desde una fecha anterior',
  between: 'Entre el {{from}} y el {{to}}',
  currencyChanged: 'Cambió la moneda',
  since: 'Desde el {{date}}',
  undoLast: 'Deshacer el último cambio de precio',
};
export default priceChange;
