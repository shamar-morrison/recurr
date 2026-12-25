import type { Strings } from '../types';
import type en from '../en/calendar';

const calendar: Strings<typeof en> = {
  tab: 'Calendário',
  headerTitle: 'Meu calendário',
  headerSubtitle: 'Todas as cobranças, dia a dia',
  export: 'Adicionar cobranças ao calendário',
  exportPremium: 'Adicionar cobranças ao calendário (Premium)',
  emptyTitle: 'Nenhuma cobrança para mostrar',
  emptyHint: 'Adicione uma assinatura para ver quando virá cada cobrança.',
  previousMonth: 'Mês anterior',
  nextMonth: 'Próximo mês',
  chargesThisMonth: 'Cobranças neste mês',
  charges_one: '{{count}} cobrança',
  charges_other: '{{count}} cobranças',
  busiest: ' · Dia mais cheio: {{date}}',
  convertedTo: ' · convertido para {{currency}}',
  noChargesOnDay: 'Nenhuma cobrança neste dia',
  dayA11y_one: '{{count}} cobrança, {{total}}',
  dayA11y_other: '{{count}} cobranças, {{total}}',
  dayCharges: '{{day}}, {{charges}}',
  todayCharges: '{{day}}, hoje, {{charges}}',
  dayNoCharges: '{{day}}, sem cobranças',
  todayNoCharges: '{{day}}, hoje, sem cobranças',
  dueToday: 'Vence hoje',
  estimated: 'Não registrada · estimada',
  paid: 'Paga',
  paidOn: 'Paga em {{date}}',
  trialEnds: 'Fim do teste · primeira cobrança · {{status}}',
  nothingToExport: 'Nada para exportar',
  nothingDue_one: 'Não há cobranças no próximo {{count}} mês.',
  nothingDue_other: 'Não há cobranças nos próximos {{count}} meses.',
  exportFailed: 'Não foi possível exportar',
  exportFailedBody: 'Não foi possível exportar seu calendário. Tente de novo.',
  exportTitle: 'Adicione as cobranças ao seu calendário',
  exportBody_one:
    'Exporta suas cobranças do próximo {{count}} mês como eventos de calendário. Seu calendário não será atualizado sozinho. Depois de alterar suas assinaturas, exporte de novo e exclua os eventos que não valem mais.',
  exportBody_other:
    'Exporta suas cobranças dos próximos {{count}} meses como eventos de calendário. Seu calendário não será atualizado sozinho. Depois de alterar suas assinaturas, exporte de novo e exclua os eventos que não valem mais.',
  exportButton: 'Exportar',
  icsTrial: 'Fim do teste grátis: primeira cobrança.',
  icsCharge: 'Cobrança ({{cycle}}).',
  icsNote:
    'Exportado do Recurr. Depois de alterar suas assinaturas, exporte de novo e exclua os eventos que não valem mais.',
};
export default calendar;
