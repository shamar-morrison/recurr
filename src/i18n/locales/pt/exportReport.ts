import type { Strings } from '../types';
import type en from '../en/exportReport';

const exportReport: Strings<typeof en> = {
  title: 'Exportação de assinaturas',
  exportedOn: 'Exportado em: {{date}}',
  service: 'Serviço',
  category: 'Categoria',
  amount: 'Valor',
  billingCycle: 'Ciclo de cobrança',
  billingDay: 'Dia da cobrança',
  paymentMethod: 'Forma de pagamento',
  trialEnds: 'Fim do teste',
  total_one: 'Total: {{count}} assinatura',
  total_other: 'Total: {{count}} assinaturas',
  dialogTitle: 'Exportar assinaturas',
};
export default exportReport;
