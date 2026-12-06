import type en from '../en/exportReport';
import type { Strings } from '../types';

const exportReport: Strings<typeof en> = {
  title: 'Exportación de suscripciones',
  exportedOn: 'Exportado el: {{date}}',
  service: 'Servicio',
  category: 'Categoría',
  amount: 'Monto',
  billingCycle: 'Ciclo de facturación',
  billingDay: 'Día de cobro',
  paymentMethod: 'Método de pago',
  trialEnds: 'Fin de la prueba',
  total_one: 'Total: {{count}} suscripción',
  total_other: 'Total: {{count}} suscripciones',
  dialogTitle: 'Exportar suscripciones',
};
export default exportReport;
