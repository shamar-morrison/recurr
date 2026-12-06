import { Link, Stack } from 'expo-router';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { t } from '@/src/i18n';

export default function NotFoundScreen() {
  const { colors } = useTheme();

  return (
    <>
      <Stack.Screen options={{ title: t('errors.notFound') }} />
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <Text style={[styles.title, { color: colors.text }]} testID="notFoundTitle">
          {t('errors.notFoundTitle')}
        </Text>
        <Text style={[styles.subtitle, { color: colors.secondaryText }]}>
          {t('errors.notFoundHint')}
        </Text>

        <Link
          href="/subscriptions"
          style={[styles.link, { backgroundColor: colors.card, borderColor: colors.border }]}
        >
          <Text style={[styles.linkText, { color: colors.tint }]}>
            {t('errors.backToSubscriptions')}
          </Text>
        </Link>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xl,
  },
  title: {
    fontSize: FONT_SIZE.xl,
    fontFamily: FONT_FAMILY.bold,
    letterSpacing: -0.2,
    marginBottom: 6,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: FONT_SIZE.md,
    textAlign: 'center',
    maxWidth: 320,
  },
  link: {
    marginTop: SPACING.xl,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
    borderRadius: BORDER_RADIUS.control,
    borderWidth: StyleSheet.hairlineWidth,
  },
  linkText: {
    fontSize: FONT_SIZE.md,
    fontFamily: FONT_FAMILY.bold,
  },
});
