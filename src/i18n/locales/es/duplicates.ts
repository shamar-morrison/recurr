import type en from '../en/duplicates';
import type { Strings } from '../types';

const duplicates: Strings<typeof en> = {
  groupTitle: 'Posible duplicado: {{name}} ×{{n}}',
  more: ' · {{n}} más',
  groupBody: 'Si una se agregó por error, elimínala. Su historial de pagos se elimina con ella.',
  keepAll: 'Conservar todas',
  keepBoth: 'Conservar ambas',
  review: 'Revisar',
  trackMany: 'Ya registras {{count}} suscripciones de {{service}}.',
  identical: 'Parece idéntica a {{service}}, que ya registras.',
  alreadyTrack: 'Ya registras {{service}} · {{price}} {{cycle}}.',
  trackedUntil: 'Registraste {{service}} hasta el {{date}}. ¿Quieres volver a suscribirte?',
  tracked: 'Registraste {{service}}. ¿Quieres volver a suscribirte?',
  viewA11y: 'Ver {{service}}',
  view: 'Ver',
};
export default duplicates;
