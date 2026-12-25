import type { Strings } from '../types';
import type en from '../en/exportReport';

const exportReport: Strings<typeof en> = {
  title: 'Abo-Export',
  exportedOn: 'Exportiert am: {{date}}',
  service: 'Dienst',
  category: 'Kategorie',
  amount: 'Betrag',
  billingCycle: 'Abrechnungszeitraum',
  billingDay: 'Abbuchungstag',
  paymentMethod: 'Zahlungsart',
  trialEnds: 'Ende der Testphase',
  total_one: 'Gesamt: {{count}} Abo',
  total_other: 'Gesamt: {{count}} Abos',
  dialogTitle: 'Abos exportieren',
};
export default exportReport;
