import type { Strings } from '../types';
import type en from '../en/categories';

const categories: Strings<typeof en> = {
  newTitle: 'Nova categoria',
  editTitle: 'Editar categoria',
  namePreview: 'Nome da categoria',
  nameField: 'Nome',
  colorField: 'Cor',
  taken: 'Já existe uma categoria chamada “{{name}}”.',
  saveFailed: 'Não foi possível salvar a categoria',
  nameEmpty: 'O nome da categoria não pode ficar vazio',
  nameTooLong: 'O nome da categoria não pode ter mais de {{max}} caracteres',
  exists: 'A categoria já existe',
  notFound: 'Categoria não encontrada',
  nameExample: 'ex.: Jogos, Viagens, Pets',
  deleteTitle: 'Excluir categoria',
  deleteBody: 'Excluir a categoria “{{name}}”?',
  deleteMove_one: 'Isso vai excluir “{{name}}” e mover {{count}} assinatura para “{{other}}”.',
  deleteMove_other: 'Isso vai excluir “{{name}}” e mover {{count}} assinaturas para “{{other}}”.',
  defaultSection: 'CATEGORIAS PADRÃO',
  default: 'Padrão',
  customSection: 'CATEGORIAS PERSONALIZADAS',
  emptyTitle: 'Nenhuma categoria personalizada ainda',
  emptyHint: 'Crie categorias personalizadas para organizar melhor suas assinaturas.',
};
export default categories;
