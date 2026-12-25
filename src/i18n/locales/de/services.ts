import type { Strings } from '../types';
import type en from '../en/services';

const services: Strings<typeof en> = {
  newTitle: 'Neuer Dienst',
  editTitle: 'Dienst bearbeiten',
  namePreview: 'Name des Dienstes',
  nameField: 'Name',
  categoryField: 'Kategorie',
  websiteField: 'Website (optional)',
  websiteHint: 'Wird für den Link „So kündigst du“ bei den zugehörigen Abos verwendet.',
  colorField: 'Farbe',
  notesField: 'Notizen (optional)',
  takenCustom: 'Du hast bereits einen Dienst namens „{{name}}“.',
  takenBuiltIn: '„{{name}}“ ist schon in der Liste. Wähle ihn dort aus.',
  saveFailed: 'Dienst konnte nicht gespeichert werden',
  customBadge: 'Eigener',
  notesPlaceholder: 'Notizen zu diesem Dienst...',
  noneFound: 'Keine Dienste gefunden',
  addNamed: '„{{name}}“ hinzufügen',
  select: 'Dienst wählen',
  search: 'Dienste suchen...',
  nameExample: 'z. B. Netflix, Spotify, Fitnessstudio',
  websiteExample: 'z. B. netflix.com',
  deleteTitle: 'Dienst löschen',
  deleteBody: '„{{name}}“ löschen?',
  customSection: 'EIGENE DIENSTE',
  emptyTitle: 'Noch keine eigenen Dienste',
  emptyHint: 'Eigene Dienste, die du beim Hinzufügen von Abos erstellst, erscheinen hier.',
  info: 'Eigene Dienste erstellst du, wenn du ein Abo hinzufügst, das nicht in unserer Datenbank ist. Hier kannst du sie bearbeiten oder löschen.',
  loadingCustom: 'Eigene Dienste werden geladen…',
};
export default services;
