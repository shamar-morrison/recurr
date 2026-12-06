import type en from '../en/duplicates';
import type { Strings } from '../types';

const duplicates: Strings<typeof en> = {
  groupTitle: 'Posible duplicado: {{name}} ×{{n}}',
  more: ' · {{n}} más',
  groupBody: 'Si una se agregó por error, elimínala. Su historial de pagos se elimina con ella.',
  keepAll: 'Conservar todas',
  keepBoth: 'Conservar ambas',
  review: 'Revisar',
};
export default duplicates;
