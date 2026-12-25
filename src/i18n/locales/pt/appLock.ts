import type { Strings } from '../types';
import type en from '../en/appLock';

const appLock: Strings<typeof en> = {
  // Named only inside sentences, so each carries its article.
  methodPasscode: 'a senha do aparelho',
  methodFace: 'o reconhecimento facial',
  methodFingerprint: 'a impressão digital',
  noPasscode: 'Nenhuma senha definida',
  setPasscode: 'Defina uma senha nas configurações do aparelho para usar o bloqueio do app.',
  tooMany: 'Muitas tentativas',
  unlockDevice: 'Desbloqueie o aparelho e tente de novo.',
  couldNotVerify: 'Não foi possível verificar',
  couldNotSave: 'Não foi possível salvar',
  notChanged: 'O bloqueio do app não foi alterado. Tente de novo.',
  requirePasscode: 'Exigir senha',
  requireMethod: 'Exigir {{method}}',
  hint: 'Desbloqueie o Recurr ao abrir. A senha do aparelho também funciona.',
  requireUnlock: 'EXIGIR DESBLOQUEIO',
  graceHint: 'Quanto tempo o Recurr pode ficar em segundo plano antes de pedir o desbloqueio.',
  immediately: 'Imediatamente',
  afterMinutes_one: 'Após {{count}} minuto',
  afterMinutes_other: 'Após {{count}} minutos',
  locked: 'O Recurr está bloqueado',
  useMethod: 'Use {{method}} para ver suas assinaturas.',
  unlock: 'Desbloquear',
  unlockWith: 'Desbloquear com {{method}}',
  unlockRecurr: 'Desbloquear o Recurr',
  turnedOff: 'Bloqueio do app desativado',
  turnedOffBody:
    'Este aparelho não tem mais senha nem biometria, por isso o bloqueio do app foi desativado. Defina uma senha nas configurações do aparelho para usá-lo de novo.',
  tooManyMessage: 'Muitas tentativas. Desbloqueie o aparelho e tente de novo.',
  turnOn: 'Ativar o bloqueio do app',
  turnOff: 'Desativar o bloqueio do app',
};
export default appLock;
