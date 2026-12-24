import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { paymentDay } from '@/src/features/subscriptions/paymentDecisions';
import type { CalendarCharge } from '../calendarData';
import { monthGrid, weekdayOrder } from '../calendarData';
import { DAY_LOGOS_HEIGHT, DayLogos } from './DayLogos';
import { appLocale, t } from '@/src/i18n';

/** Short weekday name, 0 = Sunday (Jan 4, 2026 was a Sunday). */
const weekdayName = (day: number) =>
  new Date(2026, 0, 4 + day).toLocaleDateString(appLocale(), { weekday: 'short' });

type Props = {
  year: number;
  month: number;
  firstWeekday: number;
  today: string;
  selected: string;
  byDay: Map<string, CalendarCharge[]>;
  /** Accessibility summary for a day with charges, e.g. "2 charges, $25.98". */
  describeDay: (charges: CalendarCharge[]) => string;
  onSelect: (day: string) => void;
};

export const MonthGrid = memo(function MonthGrid({
  year,
  month,
  firstWeekday,
  today,
  selected,
  byDay,
  describeDay,
  onSelect,
}: Props) {
  const { colors } = useTheme();
  const cells = monthGrid(year, month, firstWeekday);

  return (
    <View testID="calendarGrid">
      <View style={styles.row}>
        {weekdayOrder(firstWeekday).map((d) => (
          <Text key={d} style={[styles.weekday, { color: colors.secondaryText }]}>
            {weekdayName(d)}
          </Text>
        ))}
      </View>
      {Array.from({ length: 6 }, (_, week) => (
        <View key={week} style={styles.row}>
          {cells.slice(week * 7, week * 7 + 7).map((date) => {
            const day = paymentDay(date);
            const inMonth = date.getMonth() === month;
            const charges = inMonth ? (byDay.get(day) ?? []) : [];
            const isSelected = inMonth && day === selected;
            const isToday = day === today;
            const label = date.toLocaleDateString(appLocale(), { month: 'long', day: 'numeric' });
            return (
              <Pressable
                key={day}
                disabled={!inMonth}
                onPress={() => onSelect(day)}
                style={[
                  styles.cell,
                  isSelected && { backgroundColor: colors.primary },
                  !isSelected && isToday && { borderColor: colors.tint, borderWidth: 1.5 },
                ]}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected, disabled: !inMonth }}
                accessibilityLabel={
                  charges.length
                    ? t(isToday ? 'calendar.todayCharges' : 'calendar.dayCharges', {
                        day: label,
                        charges: describeDay(charges),
                      })
                    : t(isToday ? 'calendar.todayNoCharges' : 'calendar.dayNoCharges', {
                        day: label,
                      })
                }
                testID={inMonth ? `calendarDay_${day}` : undefined}
              >
                <Text
                  style={[
                    styles.dayNumber,
                    { color: isSelected ? colors.onPrimary : colors.text },
                    !inMonth && styles.outside,
                    isToday && !isSelected && { color: colors.tint },
                  ]}
                >
                  {date.getDate()}
                </Text>
                <View style={styles.logos}>
                  {charges.length > 0 && (
                    <DayLogos
                      charges={charges}
                      background={isSelected ? colors.primary : colors.card}
                    />
                  )}
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  weekday: {
    flex: 1,
    textAlign: 'center',
    fontSize: FONT_SIZE.sm,
    fontFamily: FONT_FAMILY.semiBold,
    paddingBottom: SPACING.sm,
  },
  cell: {
    flex: 1,
    // A little taller than wide: room for the number above the logos.
    aspectRatio: 0.9,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    borderRadius: BORDER_RADIUS.control,
    margin: 1,
  },
  dayNumber: { fontSize: FONT_SIZE.md, fontFamily: FONT_FAMILY.semiBold },
  outside: { opacity: 0.3 },
  logos: { height: DAY_LOGOS_HEIGHT },
});
