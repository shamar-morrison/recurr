import type { Strings } from '../types';
import type en from '../en/services';

const services: Strings<typeof en> = {
  newTitle: 'Nouveau service',
  editTitle: 'Modifier le service',
  namePreview: 'Nom du service',
  nameField: 'Nom',
  categoryField: 'Catégorie',
  websiteField: 'Site web (facultatif)',
  websiteHint: 'Utilisé pour le lien « Comment résilier » de ses abonnements.',
  colorField: 'Couleur',
  notesField: 'Notes (facultatif)',
  takenCustom: 'Vous avez déjà un service nommé « {{name}} ».',
  takenBuiltIn: '« {{name}} » est déjà dans la liste. Choisissez-le là-bas.',
  saveFailed: 'Impossible d’enregistrer le service',
  customBadge: 'Personnalisé',
  notesPlaceholder: 'Ajoutez des notes sur ce service...',
  noneFound: 'Aucun service trouvé',
  addNamed: 'Ajouter « {{name}} »',
  select: 'Choisir un service',
  search: 'Rechercher un service...',
  nameExample: 'p. ex. Netflix, Spotify, Salle de sport',
  websiteExample: 'p. ex. netflix.com',
  deleteTitle: 'Supprimer le service',
  deleteBody: 'Supprimer « {{name}} » ?',
  customSection: 'SERVICES PERSONNALISÉS',
  emptyTitle: 'Aucun service personnalisé',
  emptyHint:
    'Les services personnalisés que vous créez en ajoutant des abonnements apparaîtront ici.',
  info: 'Les services personnalisés sont ceux que vous créez en ajoutant un abonnement absent de notre base de données. Vous pouvez les modifier ou les supprimer ici.',
  loadingCustom: 'Chargement des services personnalisés…',
};
export default services;
