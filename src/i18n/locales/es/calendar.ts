import type en from '../en/calendar';
import type { Strings } from '../types';

const calendar: Strings<typeof en> = {
  tab: 'Calendario',
  headerTitle: 'Mi calendario',
  headerSubtitle: 'Todos tus cobros, día a día',
  export: 'Agregar cobros al calendario',
  exportPremium: 'Agregar cobros al calendario (Premium)',
  emptyTitle: 'No hay cobros que mostrar',
  emptyHint: 'Agrega una suscripción para ver cuándo te cobrarán.',
  previousMonth: 'Mes anterior',
  nextMonth: 'Mes siguiente',
  chargesThisMonth: 'Cobros este mes',
  charges_one: '{{count}} cobro',
  charges_other: '{{count}} cobros',
  busiest: ' · Día con más cobros: {{date}}',
  convertedTo: ' · convertido a {{currency}}',
  noChargesOnDay: 'No hay cobros este día',
  dayA11y_one: '{{count}} cobro, {{total}}',
  dayA11y_other: '{{count}} cobros, {{total}}',
  dayCharges: '{{day}}, {{charges}}',
  todayCharges: '{{day}}, hoy, {{charges}}',
  dayNoCharges: '{{day}}, sin cobros',
  todayNoCharges: '{{day}}, hoy, sin cobros',
  dueToday: 'Vence hoy',
  estimated: 'Sin registrar · estimado',
  paid: 'Pagado',
  paidOn: 'Pagado el {{date}}',
  trialEnds: 'Fin de la prueba · primer cobro · {{status}}',
  nothingToExport: 'Nada que exportar',
  nothingDue_one: 'No hay cobros en el próximo {{count}} mes.',
  nothingDue_other: 'No hay cobros en los próximos {{count}} meses.',
  exportFailed: 'No se pudo exportar',
  exportFailedBody: 'No se pudo exportar tu calendario. Inténtalo de nuevo.',
  exportTitle: 'Agrega tus cobros al calendario',
  exportBody_one:
    'Exporta tus cobros del próximo {{count}} mes como eventos de calendario. Tu calendario no se actualizará solo. Después de cambiar tus suscripciones, vuelve a exportar y elimina los eventos que ya no apliquen.',
  exportBody_other:
    'Exporta tus cobros de los próximos {{count}} meses como eventos de calendario. Tu calendario no se actualizará solo. Después de cambiar tus suscripciones, vuelve a exportar y elimina los eventos que ya no apliquen.',
  exportButton: 'Exportar',
  icsTrial: 'Fin de la prueba gratis: primer cobro.',
  icsCharge: 'Cobro ({{cycle}}).',
  icsNote:
    'Exportado desde Recurr. Después de cambiar tus suscripciones, vuelve a exportar y elimina los eventos que ya no apliquen.',
};
export default calendar;
