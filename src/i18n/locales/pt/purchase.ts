import type { Strings } from '../types';
import type en from '../en/purchase';

const purchase: Strings<typeof en> = {
  authError: 'Erro de autenticação',
  signInAgain: 'Entre na sua conta de novo.',
  completeTitle: 'Compra concluída',
  completeBody:
    'Seu acesso Premium está ativo! Houve um pequeno problema ao finalizar a transação. Se algo não funcionar, fale com o suporte e informe os dados da compra.',
  error: 'Erro na compra',
  validationFailed: 'Não foi possível validar a compra.',
  processFailed: 'Não foi possível processar a compra.',
  alreadyTitle: 'Já comprado',
  alreadyBody: 'Você já tem o Premium. Tente restaurar sua compra.',
  failed: 'A compra falhou',
  failedBody: 'Não foi possível concluir a compra. Tente de novo.',
  notAvailable: 'Não disponível',
  androidOnly: 'As compras só estão disponíveis no Android.',
  restoreAndroidOnly: 'A restauração só está disponível no Android.',
  noneFound: 'Nenhuma compra encontrada',
  noneFoundBody: 'Nenhuma compra anterior do Premium foi encontrada nesta conta.',
  noValid: 'Nenhuma compra válida',
  noValidBody: 'Não encontramos uma compra válida para restaurar.',
  restoreCompleteTitle: 'Compra restaurada',
  restoreCompleteBody:
    'Seu acesso Premium foi restaurado! Houve um pequeno problema ao finalizar. Se algo não funcionar, fale com o suporte.',
  restoreFailed: 'Não foi possível restaurar',
  restoreFailedBody: 'Não foi possível restaurar suas compras. Tente de novo.',
  couldNotValidate: 'Não foi possível validar sua compra.',
  productUnavailable: 'Este produto não está disponível',
  authFailed: 'A autenticação falhou. Entre na sua conta de novo.',
  notAuthorized: 'Sem autorização para validar esta compra.',
  serverFailed: 'A validação no servidor falhou: {{status}}',
  badResponse: 'Resposta inválida do servidor.',
  timeout: 'O tempo se esgotou. Verifique sua conexão e tente de novo.',
  validateContact: 'Não foi possível validar a compra. Fale com o suporte.',
};
export default purchase;
