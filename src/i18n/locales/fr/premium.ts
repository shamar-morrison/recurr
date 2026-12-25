import type { Strings } from '../types';
import type en from '../en/premium';

const premium: Strings<typeof en> = {
  unlimitedTitle: 'Abonnements illimités',
  unlimitedShort: 'Abonnements illimités',
  unlimitedBody:
    'Suivez tous vos abonnements sans limite. La version gratuite ne permet d’en suivre que {{limit}}.',
  exportTitle: 'Exportez vos données',
  exportShort: 'Export CSV et Markdown',
  exportBody:
    'Exportez en CSV ou en Markdown à tout moment. Vos données restent portables et sauvegardées.',
  calendarTitle: 'Export vers le calendrier',
  calendarShort: 'Prélèvements dans votre calendrier',
  calendarBody: 'Ajoutez vos prochains prélèvements au calendrier Apple, Google ou Outlook.',
  remindersTitle: 'Rappels illimités',
  remindersShort: 'Rappels illimités',
  remindersBody: 'Ne manquez aucun paiement. Définissez autant de rappels que nécessaire.',
  reportsTitle: 'Rapports détaillés',
  reportsShort: 'Rapports et analyses détaillés',
  reportsBody:
    'Consultez graphiques, tendances et analyses pour comprendre vos habitudes de dépenses.',
  budgetsTitle: 'Budgets par catégorie',
  budgetsShort: 'Budgets par catégorie',
  budgetsBody:
    'Fixez un budget mensuel pour chaque catégorie et recevez une alerte avant de le dépasser.',
  filesTitle: 'Reçus et fichiers',
  filesShort: 'Reçus et fichiers',
  filesBody:
    'Conservez reçus, factures et confirmations avec chaque abonnement et chaque prélèvement.',
  signInRequired: 'Connexion requise',
  signInToUnlock: 'Connectez-vous pour débloquer les fonctionnalités Premium.',
  signInToRestore: 'Connectez-vous pour restaurer vos achats.',
  configFailed: 'Impossible de charger la configuration.',
  checkConnection: 'Vérifiez votre connexion Internet, puis réessayez.',
  youArePremium: 'Vous êtes Premium !',
  enjoy: 'Profitez d’un accès illimité à toutes les fonctionnalités',
  goPremium: 'Passer à Premium',
  tagline: 'Profitez pleinement du suivi de vos abonnements',
  unlockFor: 'Débloquer Premium • {{price}}',
  restore: 'Restaurer l’achat',
  signInFirst: 'Connectez-vous d’abord pour débloquer Premium',
  thanks: 'Merci pour votre achat. Profitez d’un accès illimité à toutes les fonctionnalités !',
  unlocked: 'Ce qui est débloqué :',
  goHome: 'Aller à l’accueil',
  lifetime: 'ACCÈS À VIE',
  oneTime: 'Paiement unique • Sans abonnement',
  whatYouGet: 'Ce que vous obtenez',
  free: 'GRATUIT',
  upTo_one: 'Jusqu’à {{count}} abonnement',
  upTo_other: 'Jusqu’à {{count}} abonnements',
  pro: 'PRO',
  unlimitedAll: 'Illimité + toutes les fonctionnalités',
};
export default premium;
