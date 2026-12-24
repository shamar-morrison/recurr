import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ServiceLogo } from '@/src/components/ServiceLogo';
import { getServiceDomain } from '@/src/constants/services';
import { BORDER_RADIUS, FONT_FAMILY } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import type { CalendarCharge } from '../calendarData';

const LOGO = 16;
/** The gap around each circle, in the day's background color. */
const RING = 1;
/** Three circles fit a day on a 360dp-wide phone (40dp). */
const OVERLAP = 8;
const MAX_CIRCLES = 3;

export const DAY_LOGOS_HEIGHT = LOGO + RING * 2;

type Props = {
  charges: CalendarCharge[];
  /** What's behind the logos: the card, or the selected day's fill. */
  background: string;
};

/**
 * What's due on a day, as tiny overlapping round logos: up to three, or two
 * and how many more. Skipped charges are faded.
 */
export const DayLogos = memo(function DayLogos({ charges, background }: Props) {
  const { colors } = useTheme();
  const shown = charges.length > MAX_CIRCLES ? charges.slice(0, MAX_CIRCLES - 1) : charges;
  const more = charges.length - shown.length;
  const ring = { borderColor: background, backgroundColor: background };

  return (
    <View style={styles.row}>
      {shown.map((c, i) => (
        <View key={c.subscriptionId} style={[styles.ring, ring, i > 0 && styles.overlap]}>
          <ServiceLogo
            serviceName={c.serviceName}
            domain={getServiceDomain(c.serviceName)}
            size={LOGO}
            borderRadius={BORDER_RADIUS.round}
            fill
            style={{
              borderWidth: StyleSheet.hairlineWidth,
              borderColor: colors.border,
              opacity: c.status === 'skipped' ? 0.35 : 1,
            }}
          />
        </View>
      ))}
      {more > 0 && (
        <View style={[styles.ring, ring, styles.overlap]}>
          <View style={[styles.more, { backgroundColor: colors.border }]}>
            <Text style={[styles.moreText, { color: colors.text }]} allowFontScaling={false}>
              +{more}
            </Text>
          </View>
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  ring: { borderWidth: RING, borderRadius: BORDER_RADIUS.round },
  overlap: { marginLeft: -OVERLAP },
  more: {
    width: LOGO,
    height: LOGO,
    borderRadius: BORDER_RADIUS.round,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreText: { fontSize: 8, lineHeight: 10, fontFamily: FONT_FAMILY.bold },
});
