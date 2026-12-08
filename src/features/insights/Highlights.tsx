import {
  ArrowRight01Icon,
  CalendarCheckIn01Icon,
  ChartLineIcon,
  CrownIcon,
  HourglassIcon,
  PiggyBankIcon,
  RepeatIcon,
  TaskDone01Icon,
} from '@hugeicons/core-free-icons';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/src/components/ui/AppIcon';
import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { dayLabel, percentLabel } from '@/src/features/spendingHistory/parts';
import { t } from '@/src/i18n';
import { formatMoney } from '@/src/utils/formatMoney';
import type { Highlight } from './insightHighlights';

type IconType = typeof CrownIcon;

/** Each kind's icon and its colours. */
const LOOK: Record<Highlight['kind'], { icon: IconType; color: string; background: string }> = {
  trialEnding: { icon: HourglassIcon, color: '#DC2626', background: '#FEE2E2' },
  bigRenewal: { icon: RepeatIcon, color: '#D97706', background: '#FEF3C7' },
  comingUp: { icon: CalendarCheckIn01Icon, color: '#8B5CF6', background: '#EDE9FE' },
  toConfirm: { icon: TaskDone01Icon, color: '#3B82F6', background: '#DBEAFE' },
  mostExpensive: { icon: CrownIcon, color: '#D97706', background: '#FEF3C7' },
  savings: { icon: PiggyBankIcon, color: '#059669', background: '#D1FAE5' },
};

const details = (id: string) => () =>
  router.push({ pathname: '/(tabs)/(home)/subscription-details', params: { id } });

/**
 * A row's words: a short title, a detail line under it, and the figure on the
 * right with what it means under it. Kept apart so none wraps into another.
 */
interface Row {
  title: string;
  detail?: string;
  value?: string;
  caption?: string;
  onPress: (() => void) | null;
}

function describe(h: Highlight, currency: string): Row {
  switch (h.kind) {
    case 'trialEnding':
      return {
        title: h.serviceName,
        detail:
          h.days === 0
            ? t('subs.trialEndsToday')
            : h.days === 1
              ? t('subs.trialEndsTomorrow')
              : t('subs.trialEndsInDays', { count: h.days }),
        value: formatMoney(h.amount, h.currency),
        caption: t('insights.afterTrial'),
        onPress: details(h.subscriptionId),
      };
    case 'bigRenewal':
      return {
        title: h.serviceName,
        detail: t('insights.renewsOn', { date: dayLabel(new Date(h.date)) }),
        value: formatMoney(h.amount, h.currency),
        onPress: details(h.subscriptionId),
      };
    case 'comingUp':
      return {
        title: t('insights.next7Days'),
        detail: t('calendar.charges', { count: h.count }),
        value: formatMoney(h.total, currency),
        onPress: () => router.navigate('/(tabs)/(calendar)/calendar'),
      };
    case 'toConfirm':
      return {
        title: t('insights.toConfirm', { count: h.count }),
        detail: t('insights.fromLast30Days'),
        onPress: () =>
          router.push({
            pathname: '/(tabs)/(home)/payment-history',
            params: { id: h.subscriptionId, filter: 'toConfirm' },
          }),
      };
    case 'mostExpensive':
      return {
        title: h.serviceName,
        detail: t('insights.mostExpensiveShare', { share: percentLabel(h.share) }),
        value: formatMoney(h.monthly, currency),
        caption: t('insights.aMonth'),
        onPress: details(h.subscriptionId),
      };
    case 'savings':
      return h.cancelled
        ? {
            title: t('insights.savedByCancelling'),
            detail: h.splitting
              ? t('insights.plusSplitting', { amount: formatMoney(h.splitting, currency) })
              : undefined,
            value: formatMoney(h.cancelled, currency),
            onPress: null,
          }
        : {
            title: t('insights.savedBySplitting'),
            value: formatMoney(h.splitting, currency),
            caption: t('insights.aMonth'),
            onPress: null,
          };
  }
}

/** The Highlights card: what's worth knowing now, each opening where to act on it. */
export function Highlights({
  highlights,
  hasSubscriptions,
  currency,
}: {
  highlights: Highlight[];
  hasSubscriptions: boolean;
  currency: string;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.card }]} testID="insightsHighlights">
      <View style={styles.header}>
        <AppIcon icon={ChartLineIcon} color={colors.text} size={18} />
        <Text style={[styles.heading, { color: colors.text }]}>{t('insights.highlights')}</Text>
      </View>

      {!hasSubscriptions || highlights.length === 0 ? (
        <Text style={[styles.empty, { color: colors.secondaryText }]} testID="insightsEmpty">
          {hasSubscriptions ? t('insights.allQuiet') : t('insights.empty')}
        </Text>
      ) : (
        <View>
          {highlights.map((h, i) => {
            const look = LOOK[h.kind];
            const row = describe(h, currency);
            return (
              <Pressable
                key={h.kind}
                onPress={row.onPress ?? undefined}
                disabled={!row.onPress}
                accessibilityRole={row.onPress ? 'button' : undefined}
                style={[
                  styles.row,
                  i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
                ]}
                testID={`insightsHighlight_${h.kind}`}
              >
                <View style={[styles.icon, { backgroundColor: look.background }]}>
                  <AppIcon icon={look.icon} size={18} color={look.color} />
                </View>
                <View style={styles.text}>
                  <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
                    {row.title}
                  </Text>
                  {row.detail ? (
                    <Text style={[styles.detail, { color: colors.secondaryText }]}>
                      {row.detail}
                    </Text>
                  ) : null}
                </View>
                {row.value ? (
                  <View style={styles.figure}>
                    <Text
                      style={[
                        styles.value,
                        { color: h.kind === 'savings' ? colors.positive : colors.text },
                      ]}
                    >
                      {row.value}
                    </Text>
                    {row.caption ? (
                      <Text style={[styles.caption, { color: colors.secondaryText }]}>
                        {row.caption}
                      </Text>
                    ) : null}
                  </View>
                ) : null}
                {row.onPress && (
                  <AppIcon icon={ArrowRight01Icon} color={colors.secondaryText} size={16} />
                )}
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: BORDER_RADIUS.surface,
    padding: SPACING.xl,
    shadowColor: 'rgba(15,23,42,0.12)',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    gap: SPACING.lg,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  heading: { fontSize: FONT_SIZE.xl, fontFamily: FONT_FAMILY.bold, letterSpacing: -0.3 },
  empty: { fontSize: FONT_SIZE.md, lineHeight: 20 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.md,
    gap: SPACING.md,
  },
  icon: {
    width: 36,
    height: 36,
    borderRadius: BORDER_RADIUS.round,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // The title gives way (a long name ellipsizes); the figure keeps its width.
  text: { flex: 1, gap: 2 },
  title: { fontSize: FONT_SIZE.md, fontFamily: FONT_FAMILY.semiBold },
  detail: { fontSize: FONT_SIZE.sm, fontFamily: FONT_FAMILY.medium },
  figure: { alignItems: 'flex-end', gap: 2, flexShrink: 0, maxWidth: '45%' },
  value: { fontSize: FONT_SIZE.md, fontFamily: FONT_FAMILY.bold, textAlign: 'right' },
  caption: { fontSize: FONT_SIZE.sm, fontFamily: FONT_FAMILY.medium, textAlign: 'right' },
});
