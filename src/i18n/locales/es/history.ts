import type en from '../en/history';
import type { Strings } from '../types';

const history: Strings<typeof en> = {
  title: 'Historial de pagos',
  reopen: 'Vuelve a abrir el pago para continuar.',
  paidOn: 'Pagado · {{date}}',
  skipped: 'Omitido',
  estimated: 'Estimado',
  upcoming: 'Próximo',
  newPrice: ' · Precio nuevo',
  receipts_one: '{{count}} recibo',
  receipts_other: '{{count}} recibos',
  past: 'Anteriores',
  totalSoFar: 'Total hasta ahora',
  since: 'Desde',
  filterAll: 'Todos',
  filterToConfirm: 'Por confirmar',
  filterPaid: 'Pagados',
  filterSkipped: 'Omitidos',
  tapToLog: 'Toca un cobro anterior para registrarlo.',
  yearSummary_one: '{{count}} cobro · {{total}}',
  yearSummary_other: '{{count}} cobros · {{total}}',
  noPast: 'Todavía no hay cobros.',
  noUpcoming: 'No hay cobros próximos.',
};
export default history;
