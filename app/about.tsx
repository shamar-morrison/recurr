import Constants from 'expo-constants';
import { LinearGradient } from 'expo-linear-gradient';
import { router, Stack } from 'expo-router';
import React from 'react';
import { Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ArrowLeft01Icon } from '@hugeicons/core-free-icons';

import { AppIcon } from '@/src/components/ui/AppIcon';
import { BRAND_GRADIENT, PRIVACY_URL, TERMS_URL } from '@/src/constants/brand';
import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { t } from '@/src/i18n';

/** Service logos come from logo.dev, whose free plan asks for this credit. */
const LOGO_DEV_URL = 'https://logo.dev';

/**
 * The app icon, full screen: the icon's own gradient with its white R, so
 * nothing here can differ in shade from the icon or the splash screen.
 */
export default function AboutScreen() {
  const version = Constants.expoConfig?.version;
  const link = (url: string, label: string, testID: string) => (
    <Pressable
      onPress={() => Linking.openURL(url).catch(() => {})}
      accessibilityRole="link"
      hitSlop={8}
      testID={testID}
    >
      <Text style={styles.link}>{label}</Text>
    </Pressable>
  );

  return (
    <View style={styles.container} testID="aboutScreen">
      <Stack.Screen options={{ headerShown: false }} />
      <LinearGradient
        colors={BRAND_GRADIENT.colors}
        locations={BRAND_GRADIENT.locations}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={styles.container}
      >
        <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
          <View style={styles.header}>
            <Pressable
              onPress={() => router.back()}
              style={styles.backButton}
              accessibilityRole="button"
              accessibilityLabel={t('common.back')}
              testID="aboutBack"
            >
              <AppIcon icon={ArrowLeft01Icon} size={24} color="#FFFFFF" />
            </Pressable>
          </View>

          <View style={styles.content}>
            <Image
              source={require('@/assets/images/splash-icon.png')}
              style={styles.logo}
              accessibilityIgnoresInvertColors
              accessible={false}
            />
            <Text style={styles.appName} accessibilityRole="header">
              Recurr
            </Text>
            {version ? (
              <Text style={styles.version} testID="aboutVersion">
                {t('about.version', { version })}
              </Text>
            ) : null}
            <Text style={styles.description}>{t('about.description')}</Text>
          </View>

          <View style={styles.links}>
            {link(PRIVACY_URL, t('auth.privacy'), 'aboutPrivacy')}
            <Text style={styles.dot}>·</Text>
            {link(TERMS_URL, t('auth.terms'), 'aboutTerms')}
          </View>
          <View style={styles.credit}>{link(LOGO_DEV_URL, t('about.logos'), 'aboutLogos')}</View>
        </SafeAreaView>
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
  },
  backButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: BORDER_RADIUS.control,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xxl,
  },
  // The R fills ~41% of this image, as in the icon.
  logo: {
    width: 240,
    height: 240,
  },
  appName: {
    fontSize: 40,
    fontFamily: FONT_FAMILY.bold,
    letterSpacing: -0.8,
    color: '#FFFFFF',
  },
  version: {
    marginTop: SPACING.xs,
    fontSize: FONT_SIZE.md,
    fontFamily: FONT_FAMILY.medium,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  description: {
    marginTop: SPACING.xl,
    fontSize: FONT_SIZE.lg,
    lineHeight: 26,
    fontFamily: FONT_FAMILY.medium,
    textAlign: 'center',
    color: 'rgba(255, 255, 255, 0.92)',
    maxWidth: 340,
  },
  links: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    columnGap: SPACING.md,
    rowGap: SPACING.xs,
    paddingHorizontal: SPACING.xl,
  },
  credit: {
    alignItems: 'center',
    paddingHorizontal: SPACING.xl,
    paddingBottom: SPACING.xl,
  },
  link: {
    fontSize: FONT_SIZE.md,
    fontFamily: FONT_FAMILY.semiBold,
    color: '#FFFFFF',
    paddingVertical: SPACING.xs,
  },
  dot: {
    color: 'rgba(255, 255, 255, 0.6)',
    fontSize: FONT_SIZE.md,
  },
});
