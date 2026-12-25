import type { Strings } from '../types';
import type en from '../en/duplicates';

const duplicates: Strings<typeof en> = {
  groupTitle: 'Mögliches Duplikat: {{name}} ×{{n}}',
  more: ' · {{n}} weitere',
  groupBody:
    'Wenn eines versehentlich hinzugefügt wurde, lösche es. Sein Zahlungsverlauf wird mit gelöscht.',
  keepAll: 'Alle behalten',
  keepBoth: 'Beide behalten',
  review: 'Prüfen',
  trackMany: 'Du hast schon {{count}} Abos von {{service}} eingetragen.',
  identical: 'Das sieht genauso aus wie {{service}}, das du schon eingetragen hast.',
  alreadyTrack: 'Du hast {{service}} schon eingetragen · {{price}} {{cycle}}.',
  trackedUntil: 'Du hattest {{service}} bis {{date}} eingetragen. Stattdessen wieder abonnieren?',
  tracked: 'Du hattest {{service}} schon eingetragen. Stattdessen wieder abonnieren?',
  viewA11y: '{{service}} ansehen',
  view: 'Ansehen',
};
export default duplicates;
