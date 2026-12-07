import {
  AddCircleIcon,
  ArrowDownRight01Icon,
  ArrowUpRight01Icon,
  CancelCircleIcon,
  RepeatIcon,
  StopCircleIcon,
} from '@hugeicons/core-free-icons';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/src/components/ui/AppIcon';
import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { t } from '@/src/i18n';
import { convertCurrency } from '@/src/lib/currencyConversion';
import { formatMoney } from '@/src/utils/formatMoney';
import type { HistoryEvent } from './history';
import { fullDayLabel, Section, ShowMore } from './parts';

const FIRST_SHOWN = 5;

/** Compared in the new price's currency, in case that changed too. */
const isRise = (e: Extract<HistoryEvent, { kind: 'priceChange' }>) =>
  e.to > convertCurrency(e.from, e.fromCurrency, e.currency);

export function eventText(e: HistoryEvent): string {
  const name = e.serviceName;
  switch (e.kind) {
    case 'started':
      return t('spendingHistory.eventStarted', { name });
    case 'cancelled':
      return t('spendingHistory.eventCancelled', { name });
    case 'ended':
      return t('spendingHistory.eventEnded', { name });
    case 'resumed':
      return t('spendingHistory.eventResumed', { name });
    case 'priceChange': {
      const prices = {
        name,
        from: formatMoney(e.from, e.fromCurrency),
        to: formatMoney(e.to, e.currency),
      };
      return isRise(e)
        ? t('spendingHistory.eventPriceUp', prices)
        : t('spendingHistory.eventPriceDown', prices);
    }
  }
}

/** Starts, cancellations and price changes in the period, newest first. */
export function WhatChanged({
  events,
  onOpen,
}: {
  events: HistoryEvent[];
  onOpen: (subscriptionId: string) => void;
}) {
  const { colors } = useTheme();
  const [expanded, setExpanded] = useState(false);
  if (events.length === 0) return null;
  const shown = expanded ? events : events.slice(0, FIRST_SHOWN);

  const look = (e: HistoryEvent) => {
    switch (e.kind) {
      case 'started':
        return { icon: AddCircleIcon, color: colors.primary };
      case 'resumed':
        return { icon: RepeatIcon, color: colors.primary };
      case 'cancelled':
        return { icon: CancelCircleIcon, color: colors.positive };
      case 'ended':
        return { icon: StopCircleIcon, color: colors.secondaryText };
      case 'priceChange':
        return isRise(e)
          ? { icon: ArrowUpRight01Icon, color: colors.negative }
          : { icon: ArrowDownRight01Icon, color: colors.positive };
    }
  };

  return (
    <Section title={t('spendingHistory.whatChanged')} testID="historyWhatChanged">
      <View style={styles.list}>
        {shown.map((e, i) => {
          const { icon, color } = look(e);
          return (
            <Pressable
              key={`${e.subscriptionId}-${e.kind}-${+e.date}-${i}`}
              onPress={() => onOpen(e.subscriptionId)}
              style={styles.row}
              accessibilityRole="button"
              testID={`historyEvent_${i}`}
            >
              <View style={[styles.icon, { backgroundColor: colors.cardAlt }]}>
                <AppIcon icon={icon} color={color} size={18} />
              </View>
              <View style={styles.body}>
                <Text style={[styles.text, { color: colors.text }]}>{eventText(e)}</Text>
                <Text style={[styles.date, { color: colors.secondaryText }]}>
                  {fullDayLabel(e.date)}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
      {events.length > FIRST_SHOWN && (
        <ShowMore
          expanded={expanded}
          count={events.length}
          onPress={() => setExpanded((v) => !v)}
          testID="historyWhatChangedMore"
        />
      )}
    </Section>
  );
}

const styles = StyleSheet.create({
  list: { gap: SPACING.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  icon: {
    width: 36,
    height: 36,
    borderRadius: BORDER_RADIUS.round,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flex: 1, minWidth: 0, gap: 2 },
  text: { fontSize: FONT_SIZE.md, fontFamily: FONT_FAMILY.semiBold },
  date: { fontSize: FONT_SIZE.sm, fontFamily: FONT_FAMILY.medium },
});
