import type en from '../en/services';
import type { Strings } from '../types';

const services: Strings<typeof en> = {
  newTitle: 'Nuevo servicio',
  editTitle: 'Editar servicio',
  namePreview: 'Nombre del servicio',
  nameField: 'Nombre',
  categoryField: 'Categoría',
  websiteField: 'Sitio web (opcional)',
  websiteHint: 'Se usa para el enlace “Cómo cancelar” de sus suscripciones.',
  colorField: 'Color',
  notesField: 'Notas (opcional)',
  takenCustom: 'Ya tienes un servicio llamado “{{name}}”.',
  takenBuiltIn: '“{{name}}” ya está en la lista. Elígelo allí.',
  saveFailed: 'No se pudo guardar el servicio',
  customBadge: 'Personalizado',
  notesPlaceholder: 'Agrega notas sobre este servicio...',
  noneFound: 'No se encontraron servicios',
  addNamed: 'Agregar “{{name}}”',
  select: 'Elegir servicio',
  search: 'Buscar servicios...',
  nameExample: 'p. ej., Netflix, Spotify, Gimnasio',
  websiteExample: 'p. ej., netflix.com',
  deleteTitle: 'Eliminar servicio',
  deleteBody: '¿Eliminar “{{name}}”?',
  customSection: 'SERVICIOS PERSONALIZADOS',
  emptyTitle: 'Todavía no hay servicios personalizados',
  emptyHint: 'Aquí aparecerán los servicios personalizados que crees al agregar suscripciones.',
  info: 'Los servicios personalizados son los que creas al agregar una suscripción que no está en nuestra base de datos. Aquí puedes editarlos o eliminarlos.',
  loadingCustom: 'Cargando servicios personalizados…',
};
export default services;
