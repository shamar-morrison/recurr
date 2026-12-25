import type { Strings } from '../types';
import type en from '../en/services';

const services: Strings<typeof en> = {
  newTitle: 'Novo serviço',
  editTitle: 'Editar serviço',
  namePreview: 'Nome do serviço',
  nameField: 'Nome',
  categoryField: 'Categoria',
  websiteField: 'Site (opcional)',
  websiteHint: 'Usado no link “Como cancelar” das assinaturas dele.',
  colorField: 'Cor',
  notesField: 'Observações (opcional)',
  takenCustom: 'Você já tem um serviço chamado “{{name}}”.',
  takenBuiltIn: '“{{name}}” já está na lista. Escolha-o lá.',
  saveFailed: 'Não foi possível salvar o serviço',
  customBadge: 'Personalizado',
  notesPlaceholder: 'Adicione observações sobre este serviço...',
  noneFound: 'Nenhum serviço encontrado',
  addNamed: 'Adicionar “{{name}}”',
  select: 'Escolher serviço',
  search: 'Buscar serviços...',
  nameExample: 'ex.: Netflix, Spotify, Academia',
  websiteExample: 'ex.: netflix.com',
  deleteTitle: 'Excluir serviço',
  deleteBody: 'Excluir “{{name}}”?',
  customSection: 'SERVIÇOS PERSONALIZADOS',
  emptyTitle: 'Nenhum serviço personalizado ainda',
  emptyHint: 'Os serviços personalizados que você criar ao adicionar assinaturas aparecerão aqui.',
  info: 'Serviços personalizados são os que você cria ao adicionar uma assinatura que não está na nossa base de dados. Você pode editá-los ou excluí-los aqui.',
  loadingCustom: 'Carregando serviços personalizados…',
};
export default services;
