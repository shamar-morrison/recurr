import type { Strings } from '../types';
import type en from '../en/history';

const history: Strings<typeof en> = {
  title: 'Histórico de pagamentos',
  reopen: 'Abra o pagamento de novo para continuar.',
  paidOn: 'Paga · {{date}}',
  skipped: 'Pulada',
  estimated: 'Estimada',
  upcoming: 'A vencer',
  newPrice: ' · Novo preço',
  receipts_one: '{{count}} recibo',
  receipts_other: '{{count}} recibos',
  past: 'Anteriores',
  totalSoFar: 'Total até agora',
  since: 'Desde',
  filterAll: 'Todas',
  filterToConfirm: 'A confirmar',
  filterPaid: 'Pagas',
  filterSkipped: 'Puladas',
  tapToLog: 'Toque em uma cobrança anterior para registrá-la.',
  yearSummary_one: '{{count}} cobrança · {{total}}',
  yearSummary_other: '{{count}} cobranças · {{total}}',
  noPast: 'Nada foi cobrado ainda.',
  noUpcoming: 'Nenhuma cobrança prevista.',
};
export default history;
