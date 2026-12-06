import { AlertCircleIcon } from '@hugeicons/core-free-icons';
import { router } from 'expo-router';
import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/src/components/ui/AppIcon';
import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { displayEndDay } from '@/src/features/subscriptions/billingCalendar';
import type { Subscription } from '@/src/features/subscriptions/types';
import { getBillingCycleLabel } from '@/src/utils/billingCycle';
import { formatMoney } from '@/src/utils/formatMoney';
import { findMatches, isCurrent, looksIdentical } from './duplicates';
import { t } from '@/src/i18n';

type Props = {
  subscriptions: Subscription[] | undefined;
  /** The service name being entered. */
  name: string;
  /** The subscription being edited, if any. */
  self?: Pick<Subscription, 'id' | 'localOriginId'>;
  /** Price, currency and cycle being entered, to spot an identical copy. */
  draft: Pick<Subscription, 'amount' | 'currency' | 'billingCycle'>;
  formatDate: (date: Date) => string;
  /** While the editor is saving, opening another screen would break its return. */
  disabled?: boolean;
};

/** Warns, without blocking, that this service is already tracked. */
export function DuplicateNotice({
  subscriptions,
  name,
  self,
  draft,
  formatDate,
  disabled = false,
}: Props) {
  const { colors } = useTheme();
  const now = new Date();
  const matches = useMemo(
    () => findMatches(subscriptions ?? [], name, self),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- self is matched by identity
    [subscriptions, name, self?.id, self?.localOriginId]
  );
  if (matches.length === 0) return null;

  const current = matches.filter((m) => isCurrent(m, now));
  // The order is cached; whether a match is still current can change at midnight.
  const first = current[0] ?? matches[0];
  const service = first.serviceName.trim();
  let text: string;
  if (current.length > 1) text = t('duplicates.trackMany', { count: current.length, service });
  else if (current.length === 1)
    text = looksIdentical(first, draft)
      ? t('duplicates.identical', { service })
      : t('duplicates.alreadyTrack', {
          service,
          price: formatMoney(first.amount, first.currency),
          cycle: getBillingCycleLabel(first.billingCycle).toLowerCase(),
        });
  else {
    const end = displayEndDay(first);
    text = end
      ? t('duplicates.trackedUntil', { service, date: formatDate(end) })
      : t('duplicates.tracked', { service });
  }

  return (
    <View
      style={[styles.notice, { backgroundColor: colors.negativeBackground }]}
      testID="duplicateNotice"
    >
      <AppIcon icon={AlertCircleIcon} color={colors.warning} size={18} />
      <Text style={[styles.text, { color: colors.text }]}>{text}</Text>
      <Pressable
        onPress={() =>
          router.push({
            pathname: '/(tabs)/(home)/subscription-details',
            params: { id: first.id },
          })
        }
        hitSlop={8}
        disabled={disabled}
        accessibilityState={{ disabled }}
        accessibilityRole="button"
        accessibilityLabel={t('duplicates.viewA11y', { service })}
        testID="duplicateNoticeView"
      >
        <Text style={[styles.action, { color: colors.tint }, disabled && styles.disabled]}>
          {t('duplicates.view')}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.control,
    marginTop: SPACING.sm,
  },
  text: { flex: 1, fontSize: FONT_SIZE.sm, fontFamily: FONT_FAMILY.medium, lineHeight: 18 },
  action: { fontSize: FONT_SIZE.sm, fontFamily: FONT_FAMILY.bold },
  disabled: { opacity: 0.4 },
});
