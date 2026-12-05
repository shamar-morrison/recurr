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
      title: 'Unlimited Subscriptions',
      shortTitle: 'Unlimited subscriptions',
      description: `Track all your subscriptions without limits. Free users can only track ${freeTierLimit}.`,
      icon: ZapIcon,
    },
    {
      id: 'export-data',
      title: 'Export Your Data',
      shortTitle: 'Export to CSV & Markdown',
      description: 'Export to CSV or Markdown anytime. Keep your data portable and backed up.',
      icon: Upload01Icon,
    },
    {
      id: 'calendar-export',
      title: 'Calendar Export',
      shortTitle: 'Charges in your calendar',
      description: 'Add your upcoming charges to Apple, Google or Outlook Calendar.',
      icon: Calendar03Icon,
    },
    {
      id: 'unlimited-reminders',
      title: 'Unlimited Reminders',
      shortTitle: 'Unlimited reminders',
      description: 'Never miss a payment. Set as many reminders as you need.',
      icon: Notification01Icon,
    },
    {
      id: 'detailed-reports',
      title: 'Detailed Reports',
      shortTitle: 'Detailed reports & analytics',
      description: 'Access charts, trends and analytics to understand your spending patterns.',
      icon: ChartBarLineIcon,
    },
    {
      id: 'category-budgets',
      title: 'Category Budgets',
      shortTitle: 'Budgets per category',
      description: 'Set a monthly budget for each category and get warned before going over.',
      icon: Wallet01Icon,
    },
    {
      id: 'receipts-files',
      title: 'Receipts & Files',
      shortTitle: 'Receipts & files',
      description: 'Keep receipts, invoices and confirmations with each subscription and charge.',
      icon: Attachment01Icon,
    },
  ];
}
