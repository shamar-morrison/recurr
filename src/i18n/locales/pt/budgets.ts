import type { Strings } from '../types';
import type en from '../en/budgets';

const budgets: Strings<typeof en> = {
  meterLeft: '{{spent}} de {{limit}} · restam {{amount}}',
  meterOver: '{{spent}} de {{limit}} · {{amount}} acima',
  meterTrials: '{{text}} (incl. {{amount}} em testes)',
  overOverall: 'Com isso, você fica {{over}}/mês acima do seu orçamento mensal ({{limit}}).',
  overCategory:
    'Com isso, você fica {{over}}/mês acima do seu orçamento de {{category}} ({{limit}}).',
  invalidOverall: 'Digite um orçamento geral válido.',
  invalidCategory: 'Digite um orçamento válido para {{name}}.',
  costUnavailable: 'Custo atual indisponível',
  costLoading: 'Carregando o custo atual…',
  currently: 'Atualmente {{amount}}/mês',
  check: 'Confira seus orçamentos',
  saveFailed: 'Não foi possível salvar os orçamentos',
  saveFailedBody:
    'Não foi possível salvar as alterações, então seus orçamentos anteriores foram restaurados. Tente de novo.',
  intro:
    'Os orçamentos acompanham o custo mensal das suas assinaturas ativas. Um plano anual conta como um doze avos do preço a cada mês. Deixe um campo vazio para não ter orçamento.',
  overall: 'GERAL',
  monthlyBudget: 'Orçamento mensal',
  byCategory: 'POR CATEGORIA',
  premiumTitle: 'Defina um orçamento por categoria',
  premiumBody:
    'Veja quais categorias passaram do orçamento e receba um aviso antes de adicionar mais a elas. Disponível no Premium.',
  sumHint:
    'Seus orçamentos por categoria somam {{total}}, mais que seu orçamento geral de {{overall}}.',
  save: 'Salvar orçamentos',
};
export default budgets;
