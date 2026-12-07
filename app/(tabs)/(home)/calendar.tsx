import { router, Stack, useLocalSearchParams } from 'expo-router';
import * as Localization from 'expo-localization';
import {
  ArrowLeft01Icon,
  ArrowRight01Icon,
  Calendar03Icon,
  Cancel01Icon,
  Share08Icon,
} from '@hugeicons/core-free-icons';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ServiceLogo } from '@/src/components/ServiceLogo';
import { AppIcon } from '@/src/components/ui/AppIcon';
import { Button } from '@/src/components/ui/Button';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { formatDate as formatDateUtil } from '@/src/constants/dateFormats';
import { getServiceDomain } from '@/src/constants/services';
import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { useAuth } from '@/src/features/auth/AuthProvider';
import {
  calendarBounds,
  monthCharges,
  summarizeMonth,
  type CalendarCharge,
} from '@/src/features/calendar/calendarData';
import { MonthGrid } from '@/src/features/calendar/components/MonthGrid';
import { useCalendarExport } from '@/src/features/calendar/useCalendarExport';
import { calendarDay, paymentDay } from '@/src/features/subscriptions/paymentDecisions';
import { useSubscriptionsQuery } from '@/src/features/subscriptions/subscriptionsHooks';
import { useDayKey } from '@/src/hooks/useDayKey';
import { convertCurrency } from '@/src/lib/currencyConversion';
import { formatMoney } from '@/src/utils/formatMoney';
import { appLocale, t } from '@/src/i18n';

/** The locale's first weekday as a JS day index (0 = Sunday). */
function localeFirstWeekday(): number {
  try {
    const first = Localization.getCalendars()[0]?.firstWeekday;
    return first ? (first - 1) % 7 : 0;
  } catch {
    return 0;
  }
}

const monthIndex = (m: { year: number; month: number }) => m.year * 12 + m.month;

export default function CalendarScreen() {
  const { colors } = useTheme();
  const { settings, isPremium } = useAuth();
  const exportCalendar = useCalendarExport();
  const { data: subscriptions, isLoading } = useSubscriptionsQuery();
  const todayKey = useDayKey();
  const now = useMemo(() => new Date(todayKey), [todayKey]);
  const today = paymentDay(now);
  const firstWeekday = useMemo(localeFirstWeekday, []);

  // A weekly digest opens the Calendar on its first charge (?date=YYYY-MM-DD).
  const { date, at } = useLocalSearchParams<{ date?: string; at?: string }>();
  const target = useMemo(() => {
    try {
      return date ? calendarDay(date) : null;
    } catch {
      return null;
    }
  }, [date]);
  const start = target ?? now;
  const [shown, setShown] = useState({ year: start.getFullYear(), month: start.getMonth() });
  const [selected, setSelected] = useState(target ? date! : today);
  // The day to select once its month is shown, surviving the reset below.
  const pinned = useRef<string | null>(target ? date! : null);
  useEffect(() => {
    if (!target || !date) return;
    pinned.current = date;
    const year = target.getFullYear(),
      month = target.getMonth();
    // Same month: keep the state object, so the reset below doesn't run again.
    setShown((s) => (s.year === year && s.month === month ? s : { year, month }));
    setSelected(date);
    // `at` changes on every digest tap, so a repeated tap applies again.
  }, [target, date, at]);
  // Keep the selection inside the shown month: today there, else the 1st.
  useEffect(() => {
    const pin = pinned.current;
    if (pin && pin.startsWith(paymentDay(new Date(shown.year, shown.month, 1)).slice(0, 7))) {
      pinned.current = null;
      setSelected(pin);
      return;
    }
    pinned.current = null;
    const inMonth = now.getFullYear() === shown.year && now.getMonth() === shown.month;
    setSelected(inMonth ? today : paymentDay(new Date(shown.year, shown.month, 1)));
  }, [shown, today, now]);

  const subs = useMemo(() => subscriptions ?? [], [subscriptions]);
  const bounds = useMemo(() => calendarBounds(subs, now), [subs, now]);
  const byDay = useMemo(() => monthCharges(subs, shown.year, shown.month, now), [subs, shown, now]);
  const summary = useMemo(() => summarizeMonth(byDay, settings.currency), [byDay, settings]);

  const formatDate = useCallback(
    (date: Date) => formatDateUtil(date, settings.dateFormat),
    [settings.dateFormat]
  );
  const total = useCallback(
    (charges: CalendarCharge[]) =>
      charges
        .filter((c) => c.status !== 'skipped')
        .reduce((sum, c) => sum + convertCurrency(c.amount, c.currency, settings.currency), 0),
    [settings.currency]
  );
  const describeDay = useCallback(
    (charges: CalendarCharge[]) =>
      t('calendar.dayA11y', {
        count: charges.length,
        total: formatMoney(total(charges), settings.currency),
      }),
    [settings.currency, total]
  );

  const step = (delta: number) =>
    setShown((m) => {
      const next = new Date(m.year, m.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  const atFirst = monthIndex(shown) <= monthIndex(bounds.first);
  const atLast = monthIndex(shown) >= monthIndex(bounds.last);
  const onCurrentMonth = shown.year === now.getFullYear() && shown.month === now.getMonth();

  const headerLeft = useCallback(
    () => (
      <Pressable
        onPress={() => router.back()}
        style={[styles.headerButton, { backgroundColor: colors.tertiaryBackground }]}
        accessibilityLabel={t('common.back')}
        testID="calendarBack"
      >
        <AppIcon icon={ArrowLeft01Icon} color={colors.text} size={22} />
      </Pressable>
    ),
    [colors]
  );

  const headerRight = useCallback(
    () => (
      <Pressable
        onPress={exportCalendar}
        style={[styles.headerButton, { backgroundColor: colors.badgeBackground }]}
        accessibilityLabel={isPremium ? t('calendar.export') : t('calendar.exportPremium')}
        testID="calendarExport"
      >
        <AppIcon icon={Share08Icon} color={colors.tint} size={20} />
      </Pressable>
    ),
    [colors, exportCalendar, isPremium]
  );

  if (isLoading) {
    return (
      <>
        <Stack.Screen options={{ title: t('calendar.title'), headerLeft }} />
        <View style={[styles.centered, { backgroundColor: colors.background }]}>
          <ActivityIndicator color={colors.tint} size="large" />
        </View>
      </>
    );
  }

  if (subs.length === 0) {
    return (
      <>
        <Stack.Screen options={{ title: t('calendar.title'), headerLeft }} />
        <View style={[styles.centered, { backgroundColor: colors.background }]}>
          <EmptyState
            icon={<AppIcon icon={Calendar03Icon} color={colors.secondaryText} size={40} />}
            title={t('calendar.emptyTitle')}
            description={t('calendar.emptyHint')}
            action={
              <Button
                title={t('home.addSubscription')}
                onPress={() => router.push('/(tabs)/(home)/subscription-editor')}
              />
            }
            testID="calendarEmpty"
          />
        </View>
      </>
    );
  }

  const monthTitle = new Date(shown.year, shown.month, 1).toLocaleDateString(appLocale(), {
    month: 'long',
    year: 'numeric',
  });
  const dayCharges = byDay.get(selected) ?? [];
  const selectedDate = calendarDay(selected);

  return (
    <>
      <Stack.Screen options={{ title: t('calendar.title'), headerLeft, headerRight }} />
      <SafeAreaView
        style={[styles.container, { backgroundColor: colors.background }]}
        edges={['bottom']}
      >
        <ScrollView contentContainerStyle={styles.content} testID="calendarScroll">
          <View style={[styles.card, { backgroundColor: colors.card }]}>
            <View style={styles.monthBar}>
              <Pressable
                onPress={() => step(-1)}
                disabled={atFirst}
                style={[styles.navButton, atFirst && styles.disabled]}
                accessibilityLabel={t('calendar.previousMonth')}
                testID="calendarPrev"
              >
                <AppIcon icon={ArrowLeft01Icon} color={colors.text} size={20} />
              </Pressable>
              <Text style={[styles.monthTitle, { color: colors.text }]} testID="calendarMonth">
                {monthTitle}
              </Text>
              <Pressable
                onPress={() => step(1)}
                disabled={atLast}
                style={[styles.navButton, atLast && styles.disabled]}
                accessibilityLabel={t('calendar.nextMonth')}
                testID="calendarNext"
              >
                <AppIcon icon={ArrowRight01Icon} color={colors.text} size={20} />
              </Pressable>
            </View>
            {!onCurrentMonth && (
              <Pressable
                onPress={() => setShown({ year: now.getFullYear(), month: now.getMonth() })}
                style={[styles.todayButton, { backgroundColor: colors.badgeBackground }]}
                testID="calendarToday"
              >
                <Text style={[styles.todayText, { color: colors.tint }]}>{t('details.today')}</Text>
              </Pressable>
            )}
            <MonthGrid
              year={shown.year}
              month={shown.month}
              firstWeekday={firstWeekday}
              today={today}
              selected={selected}
              byDay={byDay}
              describeDay={describeDay}
              onSelect={setSelected}
            />
          </View>

          <View
            style={[styles.card, styles.summary, { backgroundColor: colors.card }]}
            testID="calendarSummary"
          >
            <Text style={[styles.summaryLabel, { color: colors.secondaryText }]}>
              {t('calendar.chargesThisMonth')}
            </Text>
            <Text style={[styles.summaryValue, { color: colors.text }]}>
              {summary.converted ? '≈ ' : ''}
              {formatMoney(summary.total, settings.currency)}
            </Text>
            <Text style={[styles.summaryMeta, { color: colors.secondaryText }]}>
              {summary.count === 0
                ? t('spending.noCharges')
                : t('calendar.charges', { count: summary.count }) +
                  (summary.busiestDay && summary.count > 1
                    ? t('calendar.busiest', {
                        date: formatDate(calendarDay(summary.busiestDay.day)),
                      })
                    : '')}
              {summary.converted ? t('calendar.convertedTo', { currency: settings.currency }) : ''}
            </Text>
          </View>

          <View style={[styles.card, { backgroundColor: colors.card }]} testID="calendarDayList">
            <View style={styles.dayHeader}>
              <Text style={[styles.dayTitle, { color: colors.text }]}>
                {selectedDate.toLocaleDateString(appLocale(), { weekday: 'long' })},{' '}
                {formatDate(selectedDate)}
              </Text>
              {dayCharges.length > 0 && (
                <Text style={[styles.dayTotal, { color: colors.secondaryText }]}>
                  {formatMoney(total(dayCharges), settings.currency)}
                </Text>
              )}
            </View>
            {dayCharges.length === 0 ? (
              <Text style={[styles.noCharges, { color: colors.secondaryText }]}>
                {t('calendar.noChargesOnDay')}
              </Text>
            ) : (
              dayCharges.map((c) => (
                <ChargeRow
                  key={`${c.subscriptionId}-${c.day}`}
                  charge={c}
                  formatDate={formatDate}
                />
              ))
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    </>
  );
}

function statusText(c: CalendarCharge, formatDate: (d: Date) => string) {
  const base = {
    upcoming: t('history.upcoming'),
    due: t('calendar.dueToday'),
    estimated: t('calendar.estimated'),
    paid:
      c.paidOn && c.paidOn !== c.day
        ? t('calendar.paidOn', { date: formatDate(calendarDay(c.paidOn)) })
        : t('calendar.paid'),
    skipped: t('history.skipped'),
  }[c.status];
  return c.trialEnd ? t('calendar.trialEnds', { status: base }) : base;
}

function ChargeRow({
  charge,
  formatDate,
}: {
  charge: CalendarCharge;
  formatDate: (d: Date) => string;
}) {
  const { colors } = useTheme();
  const skipped = charge.status === 'skipped';
  return (
    <Pressable
      onPress={() =>
        router.push({
          pathname: '/(tabs)/(home)/subscription-details',
          params: { id: charge.subscriptionId },
        })
      }
      style={styles.chargeRow}
      accessibilityRole="button"
      testID={`calendarCharge_${charge.subscriptionId}`}
    >
      <ServiceLogo
        serviceName={charge.serviceName}
        domain={getServiceDomain(charge.serviceName)}
        size={36}
      />
      <View style={styles.chargeInfo}>
        <Text style={[styles.chargeName, { color: colors.text }]} numberOfLines={1}>
          {charge.serviceName}
        </Text>
        <View style={styles.statusLine}>
          {skipped && <AppIcon icon={Cancel01Icon} color={colors.secondaryText} size={12} />}
          <Text
            style={[
              styles.chargeStatus,
              {
                color:
                  charge.status === 'due' || charge.trialEnd
                    ? colors.warning
                    : charge.status === 'paid'
                      ? colors.positive
                      : colors.secondaryText,
              },
            ]}
          >
            {statusText(charge, formatDate)}
          </Text>
        </View>
      </View>
      <View style={styles.chargeAmounts}>
        <Text
          style={[
            styles.chargeAmount,
            { color: skipped ? colors.secondaryText : colors.text },
            skipped && styles.struck,
          ]}
        >
          {formatMoney(charge.amount, charge.currency)}
        </Text>
        {charge.fullAmount !== charge.amount && (
          <Text style={[styles.chargeStatus, { color: colors.secondaryText }]}>
            {t('split.fullBill', { amount: formatMoney(charge.fullAmount, charge.currency) })}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: SPACING.xxl },
  content: { padding: SPACING.lg, gap: SPACING.lg },
  card: { borderRadius: BORDER_RADIUS.surface, padding: SPACING.lg },
  headerButton: {
    width: 40,
    height: 40,
    borderRadius: BORDER_RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  navButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: BORDER_RADIUS.control,
  },
  disabled: { opacity: 0.3 },
  monthTitle: { fontSize: FONT_SIZE.xl, fontFamily: FONT_FAMILY.bold },
  todayButton: {
    alignSelf: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: BORDER_RADIUS.round,
    marginBottom: SPACING.md,
  },
  todayText: { fontSize: FONT_SIZE.sm, fontFamily: FONT_FAMILY.semiBold },
  summary: { alignItems: 'center', gap: SPACING.xs },
  summaryLabel: {
    fontSize: FONT_SIZE.sm,
    fontFamily: FONT_FAMILY.semiBold,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  summaryValue: { fontSize: FONT_SIZE.display, fontFamily: FONT_FAMILY.bold },
  summaryMeta: { fontSize: FONT_SIZE.sm, fontFamily: FONT_FAMILY.medium, textAlign: 'center' },
  dayHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  dayTitle: { fontSize: FONT_SIZE.lg, fontFamily: FONT_FAMILY.bold, flexShrink: 1 },
  dayTotal: { fontSize: FONT_SIZE.md, fontFamily: FONT_FAMILY.semiBold },
  noCharges: {
    fontSize: FONT_SIZE.md,
    fontFamily: FONT_FAMILY.medium,
    paddingVertical: SPACING.sm,
  },
  chargeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  chargeInfo: { flex: 1, gap: 2 },
  chargeName: { fontSize: FONT_SIZE.md, fontFamily: FONT_FAMILY.semiBold },
  statusLine: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs },
  chargeStatus: { fontSize: FONT_SIZE.sm, fontFamily: FONT_FAMILY.medium },
  chargeAmounts: {
    alignItems: 'flex-end',
    gap: 2,
  },
  chargeAmount: { fontSize: FONT_SIZE.md, fontFamily: FONT_FAMILY.bold },
  struck: { textDecorationLine: 'line-through' },
});
