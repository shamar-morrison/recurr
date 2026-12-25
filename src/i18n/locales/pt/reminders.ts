import type { Strings } from '../types';
import type en from '../en/reminders';

const reminders: Strings<typeof en> = {
  removeTitle: 'Remover lembrete',
  removeBody: 'Remover o lembrete de cobrança de {{name}}?',
  removeFailed: 'Não foi possível remover o lembrete. Tente de novo.',
  clearAllTitle: 'Remover todos os lembretes',
  clearAllBody_one: 'Remover {{count}} lembrete de cobrança?',
  clearAllBody_other: 'Remover os {{count}} lembretes de cobrança?',
  clearAll: 'Remover todos',
  partialTitle: 'Concluído em parte',
  partialBody: 'Não foi possível remover os lembretes de: {{names}}. Tente de novo.',
  successTitle: 'Pronto',
  clearedAll: 'Todos os lembretes foram removidos.',
  unexpected: 'Ocorreu um erro inesperado. Tente de novo.',
  snoozeFailed: 'Não foi possível adiar o lembrete. Tente de novo.',
  trialEndsFirst: 'O teste termina antes disso',
  trialTooSoon:
    'O teste grátis de {{name}} termina cedo demais para adiar tanto. Escolha um prazo menor para receber o lembrete antes da cobrança.',
  invalidDate: 'Data inválida',
  pickFuture: 'Escolha uma data futura para adiar.',
  trialEndsOn:
    'O teste grátis de {{name}} termina em {{date}}. Escolha uma data anterior para receber o lembrete antes da cobrança.',
  notFound: 'Assinatura não encontrada. Tente de novo.',
  rescheduleFailed: 'Não foi possível reagendar',
  rescheduleFailedBody:
    'Não foi possível reagendar o lembrete (confira as permissões de notificação). O adiamento não foi alterado; tente de novo.',
  unsnoozeFailed: 'Não foi possível cancelar o adiamento. Tente de novo.',
  snoozedTo: 'Adiado para {{date}}',
  working: 'Processando…',
  unsnooze: 'Cancelar adiamento',
  snooze: 'Adiar',
  emptyTitle: 'Nenhum lembrete definido',
  noneFound: 'Nenhum lembrete encontrado',
  emptyHint:
    'Adicione lembretes às suas assinaturas para receber um aviso antes da renovação. Você pode defini-los ao criar ou editar uma assinatura.',
  noneFoundHint: 'Nenhum lembrete para assinaturas de {{category}}. Tente outra categoria.',
  viewSubscriptions: 'Ver assinaturas',
  clearFilter: 'Limpar filtro',
  count_one: '{{count}} lembrete definido',
  count_other: '{{count}} lembretes definidos',
  disabledTitle: 'As notificações estão desativadas',
  disabledBody: 'Você não receberá lembretes de cobrança até ativá-las de novo.',
  enable: 'Toque aqui para ativar as notificações',
  filterTitle: 'Filtrar por categoria',
  snoozeNamed: 'Adiar {{name}}',
  snoozeReminder: 'Adiar lembrete',
  trialNoSnooze:
    'Este teste grátis termina cedo demais para adiar. Cancele no serviço agora se não quiser manter.',
  trialSnoozeNote: 'O teste grátis termina em {{date}}, então só dá para adiar até antes disso.',
  snoozeDays_one: 'Adiar {{count}} dia',
  snoozeDays_other: 'Adiar {{count}} dias',
  snoozeWeek: 'Adiar 1 semana',
  customDate: 'Escolher data…',
  snoozing: 'Adiando…',
  snoozeUntil: 'Adiar até esta data',
};
export default reminders;
