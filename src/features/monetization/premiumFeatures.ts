/**
 * Premium Features Configuration
 *
 * Single source of truth for premium feature definitions.
 * Used by both the paywall and payment success screens.
 */

import {
  Attachment01Icon,
  Calendar03Icon,
  ChartBarLineIcon,
  Notification01Icon,
  Upload01Icon,
  Wallet01Icon,
  ZapIcon,
} from '@hugeicons/core-free-icons';
import type { IconSvgElement } from '@hugeicons/react-native';
import { t } from '@/src/i18n';

export interface PremiumFeature {
  /** Unique identifier for the feature */
  id: string;
  /** Display title shown on paywall */
  title: string;
  /** Short label for success screen */
  shortTitle: string;
  /** Description shown on paywall */
  description: string;
  /** Icon definition */
  icon: IconSvgElement;
}

/**
 * Creates the premium features list with dynamic values.
 * @param freeTierLimit - The current free tier subscription limit
 */
export function getPremiumFeatures(freeTierLimit: number): PremiumFeature[] {
  return [
    {
      id: 'unlimited-subscriptions',
      title: t('premium.unlimitedTitle'),
      shortTitle: t('premium.unlimitedShort'),
      description: t('premium.unlimitedBody', { limit: freeTierLimit }),
      icon: ZapIcon,
    },
    {
      id: 'export-data',
      title: t('premium.exportTitle'),
      shortTitle: t('premium.exportShort'),
      description: t('premium.exportBody'),
      icon: Upload01Icon,
    },
    {
      id: 'calendar-export',
      title: t('premium.calendarTitle'),
      shortTitle: t('premium.calendarShort'),
      description: t('premium.calendarBody'),
      icon: Calendar03Icon,
    },
    {
      id: 'unlimited-reminders',
      title: t('premium.remindersTitle'),
      shortTitle: t('premium.remindersShort'),
      description: t('premium.remindersBody'),
      icon: Notification01Icon,
    },
    {
      id: 'detailed-reports',
      title: t('premium.reportsTitle'),
      shortTitle: t('premium.reportsShort'),
      description: t('premium.reportsBody'),
      icon: ChartBarLineIcon,
    },
    {
      id: 'category-budgets',
      title: t('premium.budgetsTitle'),
      shortTitle: t('premium.budgetsShort'),
      description: t('premium.budgetsBody'),
      icon: Wallet01Icon,
    },
    {
      id: 'receipts-files',
      title: t('premium.filesTitle'),
      shortTitle: t('premium.filesShort'),
      description: t('premium.filesBody'),
      icon: Attachment01Icon,
    },
  ];
}
