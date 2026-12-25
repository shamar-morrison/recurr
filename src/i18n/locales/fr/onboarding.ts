import type { Strings } from '../types';
import type en from '../en/onboarding';

const onboarding: Strings<typeof en> = {
  welcomeTitle: 'Tous vos abonnements au même endroit',
  welcomeBody:
    'Voyez ce que vous payez chaque mois, recevez un rappel avant les renouvellements et repérez ce que vous pouvez résilier.',
  getStarted: 'Commencer',
  haveAccount: 'J’ai déjà un compte',
  importTitle_one: 'Ajouter l’abonnement choisi au départ ?',
  importTitle_other: 'Ajouter les {{count}} abonnements choisis au départ ?',
  importBody_one: '{{names}} sera ajouté aux abonnements déjà présents dans votre compte.',
  importBody_other: '{{names}} seront ajoutés aux abonnements déjà présents dans votre compte.',
  importAdd: 'Ajouter',
  importSkip: 'Ne pas ajouter',
  notFitTitle: 'Limite atteinte',
  notFitBody_one:
    'La version gratuite permet {{limit}} abonnements : {{names}} n’a pas été ajouté.',
  notFitBody_other:
    'La version gratuite permet {{limit}} abonnements : {{names}} n’ont pas été ajoutés.',
  importFailedTitle: 'Certains abonnements n’ont pas été ajoutés',
  importFailedBody:
    'Impossible d’ajouter {{names}} pour le moment. Nous réessaierons à la prochaine ouverture de l’appli.',
  pickTitle: 'Que payez-vous ?',
  pickBody: 'Choisissez-en jusqu’à {{max}}. Vous pourrez en ajouter d’autres plus tard.',
  pricesInLabel: 'Prix en',
  pricesIn: 'Prix en {{currency}}',
  searchPlaceholder: 'Rechercher ou saisir un nom',
  addCustom: 'Ajouter « {{name}} »',
  yourList: 'Vos abonnements · {{n}} sur {{max}}',
  editHint: 'Modifier ou retirer',
  itemPrice: '{{price}} · {{cycle}}',
  itemNext: 'Prochain paiement {{date}}',
  full: 'Vous en avez {{max}}. Connectez-vous pour en ajouter d’autres.',
  total: 'Environ {{amount}} par mois',
  continue: 'Continuer',
  skipForNow: 'Passer pour l’instant',
  price: 'Prix',
  howOften: 'À quelle fréquence',
  nextPayment: 'Prochain paiement',
  nextPaymentHelp: 'Nous vous le rappellerons avant l’échéance.',
  pickDate: 'Choisir une date',
  remove: 'Retirer',
  draftReady_one: 'Votre abonnement est prêt',
  draftReady_other: 'Vos {{count}} abonnements sont prêts',
  draftSave_one:
    'Environ {{amount}} par mois. Connectez-vous pour l’enregistrer dans votre compte.',
  draftSave_other:
    'Environ {{amount}} par mois. Connectez-vous pour les enregistrer dans votre compte.',
  needDate: 'Choisissez d’abord la date du prochain paiement',
  needPrice: 'Saisissez d’abord un prix',
  needPriceAndDate: 'Saisissez d’abord un prix et choisissez la date du prochain paiement',
  saveFailedTitle: 'Impossible de conserver votre liste',
  saveFailedBody: 'Vos abonnements n’ont pas pu être enregistrés sur ce téléphone. Réessayez.',
};
export default onboarding;
