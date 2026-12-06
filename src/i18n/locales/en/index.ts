import budgets from './budgets';
import categories from './categories';
import common from './common';
import details from './details';
import duplicates from './duplicates';
import home from './home';
import labels from './labels';
import paymentErrors from './paymentErrors';
import spending from './spending';
import stillUsing from './stillUsing';
import subs from './subs';

const en = {
  budgets,
  categories,
  common,
  details,
  duplicates,
  home,
  labels,
  paymentErrors,
  spending,
  stillUsing,
  subs,
};

export default en;
export type Translation = typeof en;
