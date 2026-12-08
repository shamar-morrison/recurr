import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BRAND_GRADIENT } from '@/src/constants/brand';
import { SERVICES } from '@/src/constants/services';
import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { getLogoUrl, logoZoom } from '@/src/features/services/useServiceLogo';
import { useReduceMotionSetting } from '@/src/hooks/useReduceMotionSetting';
import { t } from '@/src/i18n';

/** The splash screen's icon size: the welcome starts exactly where the splash ends. */
const SPLASH_ICON = 200;
/** How small the icon ends up, at the centre of the logos. */
const ICON_END_SCALE = 0.55;
const TILE = 56;
const BRAND_PURPLE = BRAND_GRADIENT.colors[2];
const ORBIT_IDS = [
  'netflix',
  'spotify',
  'youtube-premium',
  'disney-plus',
  'chatgpt-plus',
  'amazon-prime',
] as const;
const ORBIT = ORBIT_IDS.map((id) => SERVICES.find((s) => s.id === id)!).filter(Boolean);
const EASE_OUT = Easing.out(Easing.cubic);

type Props = {
  onStart: () => void;
  onSignIn: () => void;
};

/**
 * Onboarding's first screen. It opens as the splash looked (the white R on
 * brand purple), then the R rises, logos of services people pay for gather
 * around it and the welcome fades in. With reduce motion on, it simply shows
 * the final layout.
 */
export function Welcome({ onStart, onSignIn }: Props) {
  const { width, height } = useWindowDimensions();
  const reduceMotion = useReduceMotionSetting();

  // Where the icon and its logos settle: the upper part of the screen.
  const centerY = height * 0.3;
  const rx = Math.min(width * 0.36, height * 0.2);
  const ry = rx * 0.82;
  const rise = centerY - height / 2;

  const icon = useSharedValue(reduceMotion ? 1 : 0);
  const content = useSharedValue(reduceMotion ? 1 : 0);

  useEffect(() => {
    if (reduceMotion) {
      icon.value = 1;
      content.value = withTiming(1, { duration: 250, reduceMotion: ReduceMotion.Never });
      return;
    }
    icon.value = withDelay(150, withTiming(1, { duration: 750, easing: EASE_OUT }));
    content.value = withDelay(950, withTiming(1, { duration: 500, easing: EASE_OUT }));
  }, [reduceMotion, icon, content]);

  const iconStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: rise * icon.value },
      { scale: 1 - (1 - ICON_END_SCALE) * icon.value },
    ],
  }));
  const contentStyle = useAnimatedStyle(() => ({
    opacity: content.value,
    transform: [{ translateY: 16 * (1 - content.value) }],
  }));

  return (
    <LinearGradient
      colors={BRAND_GRADIENT.colors}
      locations={BRAND_GRADIENT.locations}
      start={{ x: 0.5, y: 0 }}
      end={{ x: 0.5, y: 1 }}
      style={styles.screen}
    >
      <StatusBar style="light" />
      <View style={StyleSheet.absoluteFill} pointerEvents="none" accessible={false}>
        {ORBIT.map((service, i) => {
          // Evenly round an ellipse, starting top right.
          const angle = ((-60 + i * 60) * Math.PI) / 180;
          return (
            <OrbitTile
              key={service.id}
              name={service.name}
              domain={service.domain}
              x={width / 2 + rx * Math.cos(angle) - TILE / 2}
              y={centerY + ry * Math.sin(angle) - TILE / 2}
              index={i}
              reduceMotion={reduceMotion}
            />
          );
        })}
        <Animated.View
          style={[
            styles.icon,
            { left: (width - SPLASH_ICON) / 2, top: (height - SPLASH_ICON) / 2 },
            iconStyle,
          ]}
        >
          <Image
            source={require('@/assets/images/splash-icon.png')}
            style={styles.iconImage}
            accessible={false}
          />
        </Animated.View>
      </View>

      <SafeAreaView style={styles.safe} edges={['bottom']}>
        <Animated.View style={[styles.bottom, contentStyle]} testID="welcomeContent">
          <Text style={styles.title} accessibilityRole="header">
            {t('onboarding.welcomeTitle')}
          </Text>
          <Text style={styles.body}>{t('onboarding.welcomeBody')}</Text>
          <View style={styles.actions}>
            <Pressable
              onPress={onStart}
              style={({ pressed }) => [styles.start, pressed && styles.pressed]}
              accessibilityRole="button"
              testID="welcomeStart"
            >
              <Text style={styles.startText}>{t('onboarding.getStarted')}</Text>
            </Pressable>
            <Pressable
              onPress={onSignIn}
              style={({ pressed }) => [styles.signIn, pressed && styles.pressed]}
              accessibilityRole="button"
              testID="welcomeSignIn"
            >
              <Text style={styles.signInText}>{t('onboarding.haveAccount')}</Text>
            </Pressable>
          </View>
        </Animated.View>
      </SafeAreaView>
    </LinearGradient>
  );
}

/** One service's logo on a white tile: it pops in, then bobs gently. */
function OrbitTile({
  name,
  domain,
  x,
  y,
  index,
  reduceMotion,
}: {
  name: string;
  domain?: string;
  x: number;
  y: number;
  index: number;
  reduceMotion: boolean;
}) {
  const shown = useSharedValue(reduceMotion ? 1 : 0);
  const bob = useSharedValue(0);
  const [failed, setFailed] = useState(false);
  const url = domain ? getLogoUrl(domain, 'light') : null;

  useEffect(() => {
    if (reduceMotion) {
      shown.value = 1;
      bob.value = 0;
      return;
    }
    shown.value = withDelay(500 + index * 90, withSpring(1, { damping: 12, stiffness: 140 }));
    // Each tile bobs on its own beat, so they never move in step.
    bob.value = withDelay(
      1200 + index * 230,
      withRepeat(
        withSequence(
          withTiming(-6, { duration: 1500 + index * 120, easing: Easing.inOut(Easing.sin) }),
          withTiming(0, { duration: 1500 + index * 120, easing: Easing.inOut(Easing.sin) })
        ),
        -1
      )
    );
  }, [reduceMotion, index, shown, bob]);

  const style = useAnimatedStyle(() => ({
    opacity: shown.value,
    transform: [
      { translateY: bob.value },
      { scale: 0.4 + 0.6 * shown.value },
      { rotate: `${(index % 2 ? 6 : -6) * shown.value}deg` },
    ],
  }));

  return (
    <Animated.View style={[styles.tile, { left: x, top: y }, style]}>
      {url && !failed ? (
        <Image
          source={{ uri: url }}
          style={[styles.tileImage, { transform: [{ scale: logoZoom(domain) }] }]}
          contentFit="contain"
          onError={() => setFailed(true)}
          accessible={false}
        />
      ) : (
        <Text style={styles.tileLetter}>{name[0]}</Text>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  icon: { position: 'absolute', width: SPLASH_ICON, height: SPLASH_ICON },
  iconImage: { width: SPLASH_ICON, height: SPLASH_ICON },
  tile: {
    position: 'absolute',
    width: TILE,
    height: TILE,
    borderRadius: BORDER_RADIUS.overlay,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#1E1B4B',
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  tileImage: { width: TILE - 20, height: TILE - 20 },
  tileLetter: { fontSize: FONT_SIZE.xxl, fontFamily: FONT_FAMILY.bold, color: BRAND_PURPLE },
  safe: { flex: 1, justifyContent: 'flex-end' },
  bottom: {
    paddingHorizontal: SPACING.xxl,
    paddingBottom: SPACING.lg,
    gap: SPACING.md,
  },
  title: {
    fontSize: FONT_SIZE.hero,
    fontFamily: FONT_FAMILY.bold,
    color: '#FFFFFF',
    letterSpacing: -0.8,
    lineHeight: 38,
  },
  body: {
    fontSize: FONT_SIZE.lg,
    fontFamily: FONT_FAMILY.medium,
    color: 'rgba(255,255,255,0.85)',
    lineHeight: 23,
  },
  actions: { gap: SPACING.sm, marginTop: SPACING.lg },
  start: {
    minHeight: 56,
    borderRadius: BORDER_RADIUS.control,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.lg,
  },
  startText: { fontSize: FONT_SIZE.lg, fontFamily: FONT_FAMILY.bold, color: BRAND_PURPLE },
  signIn: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.lg,
  },
  signInText: { fontSize: FONT_SIZE.md, fontFamily: FONT_FAMILY.semiBold, color: '#FFFFFF' },
  pressed: { opacity: 0.8 },
});
