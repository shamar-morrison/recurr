import type en from '../en/categories';
import type { Strings } from '../types';

const categories: Strings<typeof en> = {
  nameEmpty: 'El nombre de la categoría no puede estar vacío',
  nameTooLong: 'El nombre de la categoría no puede tener más de {{max}} caracteres',
  exists: 'La categoría ya existe',
  notFound: 'No se encontró la categoría',
  enterName: 'Escribe un nombre para la categoría.',
  nameMax: 'El nombre de la categoría debe tener {{max}} caracteres o menos.',
  duplicate: 'Categoría duplicada',
  duplicateBody: 'Esta categoría ya existe.',
  edit: 'Editar categoría',
  new: 'Nueva categoría',
  nameExample: 'p. ej., Videojuegos, Viajes, Mascotas',
};
export default categories;
