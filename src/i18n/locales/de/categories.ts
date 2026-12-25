import type { Strings } from '../types';
import type en from '../en/categories';

const categories: Strings<typeof en> = {
  newTitle: 'Neue Kategorie',
  editTitle: 'Kategorie bearbeiten',
  namePreview: 'Name der Kategorie',
  nameField: 'Name',
  colorField: 'Farbe',
  taken: 'Es gibt bereits eine Kategorie namens „{{name}}“.',
  saveFailed: 'Kategorie konnte nicht gespeichert werden',
  nameEmpty: 'Der Name der Kategorie darf nicht leer sein',
  nameTooLong: 'Der Name der Kategorie darf höchstens {{max}} Zeichen lang sein',
  exists: 'Die Kategorie gibt es bereits',
  notFound: 'Kategorie nicht gefunden',
  nameExample: 'z. B. Gaming, Reisen, Haustiere',
  deleteTitle: 'Kategorie löschen',
  deleteBody: 'Kategorie „{{name}}“ löschen?',
  deleteMove_one: '„{{name}}“ wird gelöscht und {{count}} Abo nach „{{other}}“ verschoben.',
  deleteMove_other:
    '„{{name}}“ wird gelöscht und {{count}} Abos werden nach „{{other}}“ verschoben.',
  defaultSection: 'STANDARDKATEGORIEN',
  default: 'Standard',
  customSection: 'EIGENE KATEGORIEN',
  emptyTitle: 'Noch keine eigenen Kategorien',
  emptyHint: 'Erstelle eigene Kategorien, um deine Abos besser zu ordnen.',
};
export default categories;
