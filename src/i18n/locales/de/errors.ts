import type { Strings } from '../types';
import type en from '../en/errors';

const errors: Strings<typeof en> = {
  oops: 'Hoppla',
  somethingWrong: 'Etwas ist schiefgelaufen. Versuche es noch einmal.',
  reset: 'Zurücksetzen',
  notFound: 'Nicht gefunden',
  notFoundTitle: 'Diese Seite wurde nicht gefunden.',
  notFoundHint: 'Wenn du über einen Link hierhergekommen bist, ist er vielleicht veraltet.',
  backToSubscriptions: 'Zurück zu den Abos',
};
export default errors;
