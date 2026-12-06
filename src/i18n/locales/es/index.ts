import type { Translation } from '../en';
import type { Strings } from '../types';
import about from './about';
import appLock from './appLock';
import budgets from './budgets';
import calendar from './calendar';
import categories from './categories';
import charts from './charts';
import common from './common';
import details from './details';
import digest from './digest';
import duplicates from './duplicates';
import editor from './editor';
import files from './files';
import firestoreErrors from './firestoreErrors';
import history from './history';
import home from './home';
import insights from './insights';
import labels from './labels';
import notifications from './notifications';
import paymentErrors from './paymentErrors';
import paymentLog from './paymentLog';
import priceChange from './priceChange';
import reminders from './reminders';
import restore from './restore';
import services from './services';
import settings from './settings';
import spending from './spending';
import spendingHistory from './spendingHistory';
import stillUsing from './stillUsing';
import subs from './subs';

const es: Strings<Translation> = {
  about,
  appLock,
  budgets,
  calendar,
  categories,
  charts,
  common,
  details,
  digest,
  duplicates,
  editor,
  files,
  firestoreErrors,
  history,
  home,
  insights,
  labels,
  notifications,
  paymentErrors,
  paymentLog,
  priceChange,
  reminders,
  restore,
  services,
  settings,
  spending,
  spendingHistory,
  stillUsing,
  subs,
};

export default es;
