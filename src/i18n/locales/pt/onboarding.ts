import type { Strings } from '../types';
import type en from '../en/onboarding';

const onboarding: Strings<typeof en> = {
  welcomeTitle: 'Todas as assinaturas em um só lugar',
  welcomeBody:
    'Veja quanto você paga por mês, receba lembretes antes das renovações e descubra o que dá para cancelar.',
  getStarted: 'Começar',
  haveAccount: 'Já tenho uma conta',
  importTitle_one: 'Adicionar a assinatura que você escolheu no início?',
  importTitle_other: 'Adicionar as {{count}} assinaturas que você escolheu no início?',
  importBody_one: '{{names}} será adicionada às assinaturas que já estão na sua conta.',
  importBody_other: '{{names}} serão adicionadas às assinaturas que já estão na sua conta.',
  importAdd: 'Adicionar',
  importSkip: 'Não adicionar',
  notFitTitle: 'Algumas não couberam',
  notFitBody_one:
    'O plano grátis comporta {{limit}} assinaturas, então {{names}} não foi adicionada.',
  notFitBody_other:
    'O plano grátis comporta {{limit}} assinaturas, então {{names}} não foram adicionadas.',
  importFailedTitle: 'Algumas assinaturas não foram adicionadas',
  importFailedBody:
    'Não foi possível adicionar {{names}} agora. Vamos tentar de novo na próxima vez que você abrir o app.',
  pickTitle: 'O que você paga?',
  pickBody: 'Escolha até {{max}}. Você pode adicionar mais depois.',
  pricesInLabel: 'Preços em',
  pricesIn: 'Preços em {{currency}}',
  searchPlaceholder: 'Busque ou digite um nome',
  addCustom: 'Adicionar “{{name}}”',
  yourList: 'Suas assinaturas · {{n}} de {{max}}',
  editHint: 'Alterar ou remover',
  itemPrice: '{{price}} · {{cycle}}',
  itemNext: 'Próximo pagamento {{date}}',
  full: 'Já são {{max}}. Você pode adicionar mais depois de entrar na sua conta.',
  total: 'Cerca de {{amount}} por mês',
  continue: 'Continuar',
  skipForNow: 'Pular por enquanto',
  price: 'Preço',
  howOften: 'Com que frequência',
  nextPayment: 'Próximo pagamento',
  nextPaymentHelp: 'Vamos lembrar você antes do vencimento.',
  pickDate: 'Escolha uma data',
  remove: 'Remover',
  draftReady_one: 'Sua assinatura está pronta',
  draftReady_other: 'Suas {{count}} assinaturas estão prontas',
  draftSave_one: 'Cerca de {{amount}} por mês. Entre para salvá-la na sua conta.',
  draftSave_other: 'Cerca de {{amount}} por mês. Entre para salvá-las na sua conta.',
  needDate: 'Primeiro escolha a data do próximo pagamento',
  needPrice: 'Primeiro digite um preço',
  needPriceAndDate: 'Primeiro digite um preço e escolha a data do próximo pagamento',
  saveFailedTitle: 'Não foi possível guardar sua lista',
  saveFailedBody: 'Não foi possível salvar suas assinaturas neste celular. Tente de novo.',
};
export default onboarding;
