import type en from '../en/categories';
import type { Strings } from '../types';

const categories: Strings<typeof en> = {
  nameEmpty: 'El nombre de la categoría no puede estar vacío',
  nameTooLong: 'El nombre de la categoría no puede tener más de {{max}} caracteres',
  exists: 'La categoría ya existe',
  notFound: 'No se encontró la categoría',
};
export default categories;
