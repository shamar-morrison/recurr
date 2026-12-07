import type en from '../en/insights';
import type { Strings } from '../types';

const insights: Strings<typeof en> = {
  tab: 'Estadísticas',
  title: 'Mis estadísticas',
  subtitle: 'Sigue tus hábitos de gasto',
  byCategory: 'Por categoría',
  monthlyCost: 'Costo mensual {{budget}}',
  showLess: 'Ver menos',
  showAll_one: 'Ver la {{count}} categoría',
  showAll_other: 'Ver las {{count}} categorías',
  spending: 'Gasto',
  premium: 'Premium',
  includesEstimates: 'Incluye estimaciones de los pagos que no registraste.',
  calculating: 'Calculando…',
  monthly: 'Mensual',
  yearly: 'Anual',
  highlights: 'Lo más destacado',
  empty: 'Agrega algunas suscripciones para ver totales, desgloses y próximos cobros.',
  mostExpensive: 'La más cara',
  upcomingCharge: 'Próximo cobro',
  upcomingWhen: ' · {{date}} ({{days}} d)',
  next7Days: 'Próximos 7 días',
  savedByCancelling: 'Ahorrado al cancelar',
  detailedReport: 'Ver informe detallado',
  detailedReportHint: 'Gráficos, tendencias y análisis',
  perMonth: '{{amount}}/mes',
};
export default insights;
