import type en from '../en/budgets';
import type { Strings } from '../types';

const budgets: Strings<typeof en> = {
  meterLeft: '{{spent}} de {{limit}} · quedan {{amount}}',
  meterOver: '{{spent}} de {{limit}} · te pasaste por {{amount}}',
  meterTrials: '{{text}} (incl. {{amount}} en pruebas)',
};
export default budgets;
