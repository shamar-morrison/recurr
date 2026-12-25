import type { Strings } from '../types';
import type en from '../en/onboarding';

const onboarding: Strings<typeof en> = {
  welcomeTitle: 'Alle Abos an einem Ort',
  welcomeBody:
    'Sieh, was du jeden Monat zahlst, werde vor Verlängerungen erinnert und finde heraus, was du kündigen kannst.',
  getStarted: 'Los geht’s',
  haveAccount: 'Ich habe schon ein Konto',
  importTitle_one: 'Dein am Anfang gewähltes Abo hinzufügen?',
  importTitle_other: 'Deine {{count}} am Anfang gewählten Abos hinzufügen?',
  importBody_one: '{{names}} wird zu den Abos in deinem Konto hinzugefügt.',
  importBody_other: '{{names}} werden zu den Abos in deinem Konto hinzugefügt.',
  importAdd: 'Hinzufügen',
  importSkip: 'Nicht hinzufügen',
  notFitTitle: 'Nicht alle haben gepasst',
  notFitBody_one:
    'Die Gratis-Version fasst {{limit}} Abos, deshalb wurde {{names}} nicht hinzugefügt.',
  notFitBody_other:
    'Die Gratis-Version fasst {{limit}} Abos, deshalb wurden {{names}} nicht hinzugefügt.',
  importFailedTitle: 'Einige Abos wurden nicht hinzugefügt',
  importFailedBody:
    '{{names}}: Hinzufügen gerade nicht möglich. Wir versuchen es beim nächsten Öffnen der App noch einmal.',
  pickTitle: 'Wofür zahlst du?',
  pickBody: 'Wähle bis zu {{max}}. Weitere kannst du später hinzufügen.',
  pricesInLabel: 'Preise in',
  pricesIn: 'Preise in {{currency}}',
  searchPlaceholder: 'Suchen oder Namen eingeben',
  addCustom: '„{{name}}“ hinzufügen',
  yourList: 'Deine Abos · {{n}} von {{max}}',
  editHint: 'Ändern oder entfernen',
  itemPrice: '{{price}} · {{cycle}}',
  itemNext: 'Nächste Zahlung {{date}}',
  full: 'Das sind {{max}}. Nach der Anmeldung kannst du weitere hinzufügen.',
  total: 'Etwa {{amount}} pro Monat',
  continue: 'Weiter',
  skipForNow: 'Erst mal überspringen',
  price: 'Preis',
  howOften: 'Wie oft',
  nextPayment: 'Nächste Zahlung',
  nextPaymentHelp: 'Wir erinnern dich, bevor sie fällig ist.',
  pickDate: 'Datum wählen',
  remove: 'Entfernen',
  draftReady_one: 'Dein Abo ist bereit',
  draftReady_other: 'Deine {{count}} Abos sind bereit',
  draftSave_one: 'Etwa {{amount}} pro Monat. Melde dich an, um es in deinem Konto zu speichern.',
  draftSave_other: 'Etwa {{amount}} pro Monat. Melde dich an, um sie in deinem Konto zu speichern.',
  needDate: 'Wähle zuerst das Datum der nächsten Zahlung',
  needPrice: 'Gib zuerst einen Preis ein',
  needPriceAndDate: 'Gib zuerst einen Preis ein und wähle das Datum der nächsten Zahlung',
  saveFailedTitle: 'Deine Liste konnte nicht behalten werden',
  saveFailedBody:
    'Deine Abos konnten auf diesem Handy nicht gespeichert werden. Versuche es noch einmal.',
};
export default onboarding;
