import type { Strings } from '../types';
import type en from '../en/firestoreErrors';

const firestoreErrors: Strings<typeof en> = {
  permission: 'Você não tem permissão para fazer isso',
  network: 'Erro de rede. Verifique sua conexão',
  notFound: 'O item solicitado não foi encontrado',
  timeout: 'O tempo se esgotou. Tente de novo',
  tooMany: 'Muitas solicitações. Aguarde um momento',
  unableToSave: 'Não foi possível salvar. Tente de novo',
  signIn: 'Entre na sua conta para continuar',
  generic: 'Algo deu errado. Tente de novo',
  unexpected: 'Ocorreu um erro inesperado',
};
export default firestoreErrors;
