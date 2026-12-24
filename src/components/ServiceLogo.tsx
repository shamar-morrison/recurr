import { BORDER_RADIUS, FONT_FAMILY } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { useCustomServiceColor } from '@/src/features/services/useCustomServices';
import { logoZoom, useServiceLogo } from '@/src/features/services/useServiceLogo';
import { Image } from 'expo-image';
import React, { useState } from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';

type ServiceLogoProps = {
  /** Service name (used for fallback initials) */
  serviceName: string;
  /** Domain for logo lookup (e.g., 'netflix.com') */
  domain?: string;
  /** Size of the logo container (default: 52) */
  size?: number;
  /** Corner radius of both the image and its fallback tile. */
  borderRadius?: number;
  /** The letter tile's color: else a custom service's own color, else the theme's. */
  fallbackBackgroundColor?: string;
  /** No padding: the logo reaches the edges, so a square one is cropped to a round tile. */
  fill?: boolean;
  /** Additional container style */
  style?: ViewStyle;
};

/**
 * A service logo from logo.dev: transparent, coloured for the app's theme, on
 * a soft tile with a little padding so every logo keeps the same square shape.
 * Shows the service's first letter instead when there's no domain or the logo
 * fails to load (logo.dev has none, network error), and while it loads.
 */
export function ServiceLogo({
  serviceName,
  domain,
  size = 52,
  borderRadius = BORDER_RADIUS.control,
  fallbackBackgroundColor,
  fill = false,
  style,
}: ServiceLogoProps) {
  const { colors, isDark } = useTheme();
  const { logoUrl } = useServiceLogo(domain, isDark ? 'dark' : 'light');
  // A few logos come with wide empty margins: drawn larger to match the rest.
  const zoom = logoZoom(domain);
  // Kept per URL, so a theme switch (a new URL) tries again.
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);

  // A custom service's color makes its letter tile its logo (white letter).
  const customColor = useCustomServiceColor(serviceName);
  const tileColor = fallbackBackgroundColor ?? customColor;
  const bgColor = tileColor ?? colors.cardAlt;
  const letterColor = tileColor ? '#FFFFFF' : colors.text;

  const containerStyle: ViewStyle = {
    width: size,
    height: size,
    borderRadius,
    ...style,
  };

  // Calculate proportional font size for initials
  // (never too small to read, on the calendar's tiny logos)
  const fontSize = Math.max(9, Math.round(size * 0.35));
  const initial = (serviceName[0] ?? '?').toUpperCase();

  if (logoUrl && failedUrl !== logoUrl) {
    return (
      <View
        style={[
          styles.container,
          containerStyle,
          { backgroundColor: bgColor, padding: fill ? 0 : Math.round(size * 0.12) },
        ]}
        testID="serviceLogo"
      >
        {/* The letter until the logo loads: gone after, or it shows through. */}
        {loadedUrl !== logoUrl && (
          <View style={styles.fallbackLayer} testID="serviceLogoLetter">
            <Text style={[styles.initialText, { fontSize, color: letterColor }]}>{initial}</Text>
          </View>
        )}
        <Image
          source={{ uri: logoUrl }}
          style={[styles.image, zoom !== 1 && { transform: [{ scale: zoom }] }]}
          contentFit="contain"
          transition={200}
          onLoad={() => setLoadedUrl(logoUrl)}
          onError={() => setFailedUrl(logoUrl)}
          cachePolicy="disk"
          recyclingKey={logoUrl}
          testID="serviceLogoImage"
        />
      </View>
    );
  }

  return (
    <View style={[styles.container, styles.fallback, containerStyle, { backgroundColor: bgColor }]}>
      <Text style={[styles.initialText, { fontSize, color: letterColor }]}>{initial}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: '100%',
    zIndex: 1,
  },
  fallbackLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 0,
  },
  fallback: {},
  initialText: {
    fontFamily: FONT_FAMILY.bold,
  },
});
