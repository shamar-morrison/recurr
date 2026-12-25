import type { Strings } from '../types';
import type en from '../en/authErrors';

const authErrors: Strings<typeof en> = {
  title: 'Erro ao entrar',
  minLength_one: 'Ter pelo menos {{count}} caractere',
  minLength_other: 'Ter pelo menos {{count}} caracteres',
  maxLength_one: 'Ter no máximo {{count}} caractere',
  maxLength_other: 'Ter no máximo {{count}} caracteres',
  lowercase: 'Incluir uma letra minúscula',
  uppercase: 'Incluir uma letra maiúscula',
  number: 'Incluir um número',
  special: 'Incluir um caractere especial',
  passwordMust: 'Sua senha deve:',
  noGoogleAccount: 'Nenhuma conta do Google encontrada. Tente de novo.',
  inProgress: 'Login em andamento',
  inProgressBody: 'Aguarde a conclusão do login atual.',
  playServices: 'O Google Play Services não está disponível neste aparelho.',
  googleFailed: 'Não foi possível entrar com o Google. Tente de novo.',
  createTitle: 'Criar conta?',
  createBody: 'Nenhuma conta foi encontrada com este e-mail e senha. Quer criar uma agora?',
  createButton: 'Criar conta',
  existsTitle: 'A conta já existe',
  existsBody:
    'Já existe uma conta com este e-mail. Use a senha correta ou continue com o Google, se foi assim que você entrou da primeira vez.',
  tooMany: 'Muitas tentativas. Aguarde um momento e tente de novo.',
  network: 'Erro de rede. Verifique sua conexão e tente de novo.',
  emailFailed: 'Não foi possível continuar com e-mail. Tente de novo.',
  incorrect: 'E-mail ou senha incorretos.',
};
export default authErrors;
