import type { Strings } from '../types';
import type en from '../en/priceChange';

const priceChange: Strings<typeof en> = {
  title: 'Hat sich der Preis geändert?',
  whenTitle: 'Wann hat er sich geändert?',
  save: 'Preisänderung speichern',
  saveFix: 'Bisherige Zahlungen korrigieren',
  changed: 'Der Preis hat sich geändert',
  changedHint:
    'Bisherige Zahlungen bleiben bei {{old}}. {{new}} gilt ab einem Datum, das du wählst.',
  fix: 'Einen Fehler korrigieren',
  fixSince:
    '{{old}} war falsch. Zahlungen seit {{date}} werden auf {{new}} geändert. Früher eingetragene Preise bleiben erhalten.',
  fixAll: '{{old}} war falsch. Alle bisherigen Zahlungen werden auf {{new}} geändert.',
  fromNext: 'Ab der nächsten Abbuchung',
  fromEarlier: 'Ab einem früheren Datum',
  between: 'Zwischen {{from}} und {{to}}',
  currencyChanged: 'Die Währung hat sich geändert',
  since: 'Seit {{date}}',
  undoLast: 'Letzte Preisänderung rückgängig machen',
};
export default priceChange;
