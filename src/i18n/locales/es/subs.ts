import type en from '../en/subs';
import type { Strings } from '../types';

const subs: Strings<typeof en> = {
  trialEndsToday: 'La prueba termina hoy',
  trialEndsTomorrow: 'La prueba termina mañana',
  trialEndsInDays_one: 'La prueba termina en {{count}} día',
  trialEndsInDays_other: 'La prueba termina en {{count}} días',
  notStarted: 'Sin empezar',
  years_one: '{{count}} año',
  years_other: '{{count}} años',
  months_one: '{{count}} mes',
  months_other: '{{count}} meses',
  days_one: '{{count}} día',
  days_other: '{{count}} días',
  billedAppStore: 'Facturada a través de App Store',
  billedGooglePlay: 'Facturada a través de Google Play',
  cancelOn: 'Cancelar en {{name}}',
};
export default subs;
