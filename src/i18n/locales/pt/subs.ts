import type { Strings } from '../types';
import type en from '../en/subs';

const subs: Strings<typeof en> = {
  trialEndsToday: 'O teste termina hoje',
  trialEndsTomorrow: 'O teste termina amanhã',
  trialEndsInDays_one: 'O teste termina em {{count}} dia',
  trialEndsInDays_other: 'O teste termina em {{count}} dias',
  notStarted: 'Não começou',
  years_one: '{{count}} ano',
  years_other: '{{count}} anos',
  months_one: '{{count}} mês',
  months_other: '{{count}} meses',
  days_one: '{{count}} dia',
  days_other: '{{count}} dias',
  billedAppStore: 'Cobrada pela App Store',
  billedGooglePlay: 'Cobrada pelo Google Play',
  cancelOn: 'Cancelar em {{name}}',
};
export default subs;
