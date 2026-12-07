import { HelpCircleIcon } from '@hugeicons/core-free-icons';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/src/components/ui/AppIcon';
import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { priceWithShare } from '@/src/features/subscriptions/split';
import type { StillUsingCheck } from './stillUsing';
import { appLocale, t } from '@/src/i18n';

type Props = {
  checks: StillUsingCheck[];
  onKeep: (subscriptionId: string) => void;
  onNotAnymore: (subscriptionId: string) => void;
  onLater: (subscriptionId: string) => void;
};

/**
 * How long the card waits after a tap before it goes. Removing it at once
 * moves the list up under the finger, and on Android that same tap could
 * open the subscription that slid into its place.
 */
export const LEAVE_MS = 150;

const day = (date: Date) =>
  date.toLocaleDateString(appLocale(), { weekday: 'short', month: 'short', day: 'numeric' });

/** What's at stake: the charge the answer can still save. */
export function describeCheck({ sub, reason, charge }: StillUsingCheck): string {
  const price = priceWithShare(charge.fullAmount, charge.amount, charge.currency);
  const when = { day: day(charge.date), price };
  if (reason === 'trial') return t('stillUsing.trialEnds', when);
  if (reason === 'renewal') {
    if (sub.billingCycle === 'Yearly') return t('stillUsing.renewalYearly', when);
    if (sub.billingCycle === 'Semiannual') return t('stillUsing.renewalSemiannual', when);
    if (sub.billingCycle === 'Quarterly') return t('stillUsing.renewalQuarterly', when);
  }
  return t('stillUsing.nextCharge', when);
}

/** One "Still using?" question at a time on the home screen, with a count of the rest. */
export function StillUsingCard({ checks, onKeep, onNotAnymore, onLater }: Props) {
  const { colors } = useTheme();
  // The question being answered; its buttons are off until it goes.
  const [leaving, setLeaving] = useState<string | null>(null);
  const check = checks[0];
  if (!check) return null;
  const { sub } = check;
  const isLeaving = leaving === sub.id;
  const answer = (pass: (subscriptionId: string) => void) => () => {
    setLeaving(sub.id);
    setTimeout(() => {
      // Cleared, so the same subscription can be asked about again later.
      setLeaving(null);
      pass(sub.id);
    }, LEAVE_MS);
  };

  return (
    <View
      style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
      testID="stillUsingCard"
    >
      <View style={styles.header}>
        <AppIcon icon={HelpCircleIcon} color={colors.tint} size={18} />
        <Text style={[styles.title, { color: colors.text }]} numberOfLines={2}>
          {t('stillUsing.title', { name: sub.serviceName })}
        </Text>
        {checks.length > 1 && (
          <Text style={[styles.count, { color: colors.secondaryText }]} testID="stillUsingCount">
            {t('stillUsing.count', { total: checks.length })}
          </Text>
        )}
      </View>
      <Text style={[styles.body, { color: colors.secondaryText }]}>{describeCheck(check)}</Text>
      <View style={styles.actions}>
        <Pressable
          onPress={answer(onLater)}
          disabled={isLeaving}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityState={{ disabled: isLeaving }}
          testID="stillUsingLater"
        >
          <Text style={[styles.secondary, { color: colors.secondaryText }]}>
            {t('stillUsing.later')}
          </Text>
        </Pressable>
        <Pressable
          onPress={answer(onNotAnymore)}
          disabled={isLeaving}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityState={{ disabled: isLeaving }}
          testID="stillUsingNo"
        >
          <Text style={[styles.secondary, { color: colors.text }]}>{t('stillUsing.no')}</Text>
        </Pressable>
        <Pressable
          onPress={answer(onKeep)}
          disabled={isLeaving}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityState={{ disabled: isLeaving }}
          testID="stillUsingKeep"
        >
          <Text style={[styles.primary, { color: colors.tint }]}>{t('stillUsing.keep')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: BORDER_RADIUS.surface,
    borderWidth: 1,
    padding: SPACING.md,
    gap: SPACING.xs,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  title: { flex: 1, fontSize: FONT_SIZE.md, fontFamily: FONT_FAMILY.semiBold },
  count: { fontSize: FONT_SIZE.sm, fontFamily: FONT_FAMILY.medium },
  body: { fontSize: FONT_SIZE.sm, fontFamily: FONT_FAMILY.medium, lineHeight: 18 },
  actions: {
    flexWrap: 'wrap',
    rowGap: SPACING.sm,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: SPACING.xl,
    marginTop: SPACING.xs,
  },
  secondary: { fontSize: FONT_SIZE.sm, fontFamily: FONT_FAMILY.semiBold },
  primary: { fontSize: FONT_SIZE.sm, fontFamily: FONT_FAMILY.bold },
});
