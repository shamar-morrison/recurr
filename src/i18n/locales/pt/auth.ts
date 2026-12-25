import type { Strings } from '../types';
import type en from '../en/auth';

const auth: Strings<typeof en> = {
  missingTitle: 'Faltam informações',
  missingBody: 'Digite seu e-mail e sua senha para continuar.',
  invalidEmailTitle: 'E-mail inválido',
  invalidEmailBody: 'Digite um endereço de e-mail válido.',
  welcome: 'Boas-vindas ao Recurr',
  subtitle: 'Entre para manter suas assinaturas sincronizadas em todos os seus aparelhos.',
  email: 'E-mail',
  password: 'Senha',
  hidePassword: 'Ocultar senha',
  showPassword: 'Mostrar senha',
  continueEmail: 'Continuar com e-mail',
  continueGoogle: 'Continuar com o Google',
  agreeStart: 'Ao continuar, você concorda com nossos',
  terms: 'Termos de Serviço',
  and: 'e nossa',
  privacy: 'Política de Privacidade',
  agreeEnd: '.',
  or: 'ou',
};
export default auth;
