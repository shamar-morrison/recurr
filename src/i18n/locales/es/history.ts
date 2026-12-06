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
  pastCharges: 'Cobros anteriores',
  summary:
    '{{paid}} pagados · {{skipped}} omitidos · {{estimated}} estimados. Toca un cobro anterior para registrarlo.',
  all: 'Todos los pagos',
  loadOlder: 'Cargar cobros anteriores',
};
export default history;
