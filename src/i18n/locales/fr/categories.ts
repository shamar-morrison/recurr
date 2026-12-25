import type { Strings } from '../types';
import type en from '../en/categories';

const categories: Strings<typeof en> = {
  newTitle: 'Nouvelle catégorie',
  editTitle: 'Modifier la catégorie',
  namePreview: 'Nom de la catégorie',
  nameField: 'Nom',
  colorField: 'Couleur',
  taken: 'Il existe déjà une catégorie nommée « {{name}} ».',
  saveFailed: 'Impossible d’enregistrer la catégorie',
  nameEmpty: 'Le nom de la catégorie ne peut pas être vide',
  nameTooLong: 'Le nom de la catégorie ne peut pas dépasser {{max}} caractères',
  exists: 'Cette catégorie existe déjà',
  notFound: 'Catégorie introuvable',
  nameExample: 'p. ex. Jeux, Voyages, Animaux',
  deleteTitle: 'Supprimer la catégorie',
  deleteBody: 'Supprimer la catégorie « {{name}} » ?',
  deleteMove_one:
    'Cela supprimera « {{name}} » et déplacera {{count}} abonnement vers « {{other}} ».',
  deleteMove_other:
    'Cela supprimera « {{name}} » et déplacera {{count}} abonnements vers « {{other}} ».',
  defaultSection: 'CATÉGORIES PAR DÉFAUT',
  default: 'Par défaut',
  customSection: 'CATÉGORIES PERSONNALISÉES',
  emptyTitle: 'Aucune catégorie personnalisée',
  emptyHint: 'Créez des catégories personnalisées pour mieux organiser vos abonnements.',
};
export default categories;
