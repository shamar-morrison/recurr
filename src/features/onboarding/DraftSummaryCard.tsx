import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ServiceLogo } from '@/src/components/ServiceLogo';
import { getServiceDomain } from '@/src/constants/services';
import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { t } from '@/src/i18n';
import { formatMoney } from '@/src/utils/formatMoney';

import { draftMonthlyTotal, loadDraft, type OnboardingDraft } from './draft';

const LOGO = 32;

/**
 * On the sign-in screen while onboarding's subscriptions wait for an
 * account: what they are and what they cost, and that signing in saves them.
 */
export function DraftSummaryCard() {
  const { colors } = useTheme();
  const [draft, setDraft] = useState<OnboardingDraft | null>(null);

  useEffect(() => {
    let alive = true;
    void loadDraft().then((d) => alive && setDraft(d));
    return () => {
      alive = false;
    };
  }, []);

  if (!draft?.items.length) return null;
  const count = draft.items.length;
  return (
    <View
      style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
      testID="authDraftCard"
    >
      <View style={styles.logos} accessible={false}>
        {draft.items.map((item, i) => (
          <View
            key={item.key}
            style={[
              styles.logo,
              { borderColor: colors.card, marginLeft: i ? -SPACING.sm : 0, zIndex: count - i },
            ]}
          >
            <ServiceLogo
              serviceName={item.serviceName}
              domain={getServiceDomain(item.serviceName)}
              size={LOGO}
            />
          </View>
        ))}
      </View>
      <View style={styles.text}>
        <Text style={[styles.title, { color: colors.text }]}>
          {t('onboarding.draftReady', { count })}
        </Text>
        <Text style={[styles.body, { color: colors.secondaryText }]}>
          {t('onboarding.draftSave', {
            count,
            amount: formatMoney(draftMonthlyTotal(draft.items), draft.currency),
          })}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: SPACING.md,
    padding: SPACING.lg,
    borderRadius: BORDER_RADIUS.surface,
    borderWidth: 1,
  },
  logos: { flexDirection: 'row' },
  logo: { borderWidth: 2, borderRadius: BORDER_RADIUS.control + 2 },
  text: { gap: 2 },
  title: { fontSize: FONT_SIZE.lg, fontFamily: FONT_FAMILY.bold },
  body: { fontSize: FONT_SIZE.md, fontFamily: FONT_FAMILY.medium, lineHeight: 20 },
});
