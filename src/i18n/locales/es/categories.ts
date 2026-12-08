import type en from '../en/categories';
import type { Strings } from '../types';

const categories: Strings<typeof en> = {
  newTitle: 'Nueva categoría',
  editTitle: 'Editar categoría',
  namePreview: 'Nombre de la categoría',
  nameField: 'Nombre',
  colorField: 'Color',
  taken: 'Ya hay una categoría llamada “{{name}}”.',
  saveFailed: 'No se pudo guardar la categoría',
  nameEmpty: 'El nombre de la categoría no puede estar vacío',
  nameTooLong: 'El nombre de la categoría no puede tener más de {{max}} caracteres',
  exists: 'La categoría ya existe',
  notFound: 'No se encontró la categoría',
  nameExample: 'p. ej., Videojuegos, Viajes, Mascotas',
  deleteTitle: 'Eliminar categoría',
  deleteBody: '¿Eliminar la categoría “{{name}}”?',
  deleteMove_one: 'Se eliminará “{{name}}” y {{count}} suscripción pasará a “{{other}}”.',
  deleteMove_other: 'Se eliminará “{{name}}” y {{count}} suscripciones pasarán a “{{other}}”.',
  defaultSection: 'CATEGORÍAS PREDETERMINADAS',
  default: 'Predeterminada',
  customSection: 'CATEGORÍAS PERSONALIZADAS',
  emptyTitle: 'Todavía no hay categorías personalizadas',
  emptyHint: 'Crea categorías personalizadas para organizar mejor tus suscripciones.',
};
export default categories;
