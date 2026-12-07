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
  premium: 'Premium',
  calculating: 'Calculando…',
  costTitle: 'Tus suscripciones cuestan',
  perYear: 'al año',
  monthAndDay: '{{month}} al mes · unos {{day}} al día',
  noActive: 'No hay nada que se vuelva a cobrar.',
  activeLabel_one: 'activa',
  activeLabel_other: 'activas',
  paidLast12Months: 'pagado en los últimos 12 meses',
  priceRises_one: 'por {{count}} subida de precio en 12 meses',
  priceRises_other: 'por {{count}} subidas de precio en 12 meses',
  aboutFigures: 'Sobre estas cifras',
  figuresNote:
    'Los costos actuales solo cuentan lo que se volverá a cobrar. Todas las cifras cuentan solo tu parte de los costos compartidos. La cifra de 12 meses también cuenta las suscripciones que terminaron, con estimaciones de los pagos que no registraste.',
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
