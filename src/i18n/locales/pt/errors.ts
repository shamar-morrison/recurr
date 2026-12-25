import type { Strings } from '../types';
import type en from '../en/errors';

const errors: Strings<typeof en> = {
  oops: 'Ops',
  somethingWrong: 'Algo deu errado. Tente de novo.',
  reset: 'Reiniciar',
  notFound: 'Não encontrada',
  notFoundTitle: 'Não encontramos essa tela.',
  notFoundHint: 'Se você chegou aqui por um link, ele pode estar desatualizado.',
  backToSubscriptions: 'Voltar às assinaturas',
};
export default errors;
