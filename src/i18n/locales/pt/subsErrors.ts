import type { Strings } from '../types';
import type en from '../en/subsErrors';

const subsErrors: Strings<typeof en> = {
  invalidCache: 'Cache de assinaturas inválido.',
  damagedCache: 'Não é possível substituir uma assinatura danificada no cache.',
  signInFirst: 'Entre na sua conta primeiro.',
  verifyLocal: 'Não foi possível verificar as assinaturas locais.',
  sameAccount: 'Entre na mesma conta.',
  chargeGone: 'Esta cobrança não está mais no calendário.',
  gone: 'A assinatura não existe mais.',
  syncFirst: 'Sincronize as alterações da assinatura antes de registrar este pagamento.',
  identityConflict: 'Conflito de identidade da assinatura.',
  deleted: 'Esta assinatura foi excluída.',
  connectToVerify: 'Conecte-se para comparar esta mudança de datas com o histórico de pagamentos.',
  reminderChanged: 'As configurações do lembrete mudaram.',
  scheduleConflict: 'O calendário entra em conflito com a cobrança registrada em {{date}}.',
};
export default subsErrors;
