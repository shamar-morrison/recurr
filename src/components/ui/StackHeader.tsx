import { router } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { ArrowLeft01Icon } from '@hugeicons/core-free-icons';

import { AppIcon } from '@/src/components/ui/AppIcon';

interface StackHeaderProps {
  title?: string;
  subtitle?: string;
  showBack?: boolean;
  headerRight?: React.ReactNode;
  headerLeft?: React.ReactNode;
}

export function StackHeader({
  title,
  subtitle,
  showBack = false,
  headerRight,
  headerLeft,
}: StackHeaderProps) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();

  const handleBack = () => {
    router.back();
  };

  return (
    <View
      style={[
        styles.container,
        {
          paddingTop: insets.top + 8,
          backgroundColor: colors.background,
        },
      ]}
    >
      <View style={styles.content}>
        {/* Left side - only render if there's content */}
        {(showBack || headerLeft) && (
          <View style={styles.leftContainer}>
            {headerLeft ? (
              headerLeft
            ) : showBack ? (
              <Pressable
                onPress={handleBack}
                style={[
                  styles.backButton,
                  {
                    backgroundColor: colors.tertiaryBackground,
                  },
                ]}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <AppIcon icon={ArrowLeft01Icon} color={colors.text} size={22} />
              </Pressable>
            ) : null}
          </View>
        )}

        {/* Center - Title */}
        <View
          style={[styles.titleContainer, !(showBack || headerLeft) && styles.titleContainerNoLeft]}
        >
          {title && (
            <Text
              style={[styles.title, { color: colors.text }]}
              numberOfLines={1}
              // Longer translations (e.g. Spanish) shrink a little before cutting off.
              adjustsFontSizeToFit
              minimumFontScale={0.8}
            >
              {title}
            </Text>
          )}
          {subtitle && (
            <Text style={[styles.subtitle, { color: colors.secondaryText }]} numberOfLines={1}>
              {subtitle}
            </Text>
          )}
        </View>

        {/* Right side */}
        <View style={styles.rightContainer}>{headerRight}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.md,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
  },
  leftContainer: {
    minWidth: 44,
    alignItems: 'flex-start',
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: BORDER_RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleContainer: {
    flex: 1,
    alignItems: 'flex-start',
    paddingHorizontal: 8,
    gap: 2,
  },
  titleContainerNoLeft: {
    paddingLeft: 0,
  },
  title: {
    fontSize: FONT_SIZE.xxl,
    fontFamily: FONT_FAMILY.bold,
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: FONT_SIZE.md,
    fontFamily: FONT_FAMILY.medium,
  },
  rightContainer: {
    minWidth: 44,
    alignItems: 'flex-end',
  },
});
