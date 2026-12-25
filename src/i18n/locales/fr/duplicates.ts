import type { Strings } from '../types';
import type en from '../en/duplicates';

const duplicates: Strings<typeof en> = {
  groupTitle: 'Doublon possible : {{name}} ×{{n}}',
  more: ' · {{n}} de plus',
  groupBody:
    'Si l’un d’eux a été ajouté par erreur, supprimez-le. Son historique de paiements sera supprimé aussi.',
  keepAll: 'Tout garder',
  keepBoth: 'Garder les deux',
  review: 'Vérifier',
  trackMany: 'Vous suivez déjà {{count}} abonnements {{service}}.',
  identical: 'Cet abonnement semble identique à {{service}}, que vous suivez déjà.',
  alreadyTrack: 'Vous suivez déjà {{service}} · {{price}} {{cycle}}.',
  trackedUntil: 'Vous avez suivi {{service}} jusqu’au {{date}}. Vous réabonner à la place ?',
  tracked: 'Vous avez déjà suivi {{service}}. Vous réabonner à la place ?',
  viewA11y: 'Voir {{service}}',
  view: 'Voir',
};
export default duplicates;
