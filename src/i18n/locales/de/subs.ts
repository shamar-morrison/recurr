import type { Strings } from '../types';
import type en from '../en/subs';

const subs: Strings<typeof en> = {
  trialEndsToday: 'Testphase endet heute',
  trialEndsTomorrow: 'Testphase endet morgen',
  trialEndsInDays_one: 'Testphase endet in {{count}} Tag',
  trialEndsInDays_other: 'Testphase endet in {{count}} Tagen',
  notStarted: 'Noch nicht gestartet',
  years_one: '{{count}} Jahr',
  years_other: '{{count}} Jahre',
  months_one: '{{count}} Monat',
  months_other: '{{count}} Monate',
  days_one: '{{count}} Tag',
  days_other: '{{count}} Tage',
  billedAppStore: 'Abrechnung über den App Store',
  billedGooglePlay: 'Abrechnung über Google Play',
  cancelOn: 'Bei {{name}} kündigen',
};
export default subs;
