import { Tick02Icon } from '@hugeicons/core-free-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppIcon } from '@/src/components/ui/AppIcon';
import { SERVICE_COLORS } from '@/src/constants/customServices';
import { BORDER_RADIUS, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { t } from '@/src/i18n';

type Props = {
  value: string;
  onChange: (color: string) => void;
  disabled?: boolean;
  /** Each swatch's testID is this plus "Color_" and its color. */
  testIDPrefix: string;
};

/** The app's colors for services and categories, one to pick. */
export function ColorSwatches({ value, onChange, disabled, testIDPrefix }: Props) {
  const { colors } = useTheme();
  return (
    <View style={styles.row} accessibilityRole="radiogroup">
      {SERVICE_COLORS.map((swatch, i) => {
        const on = swatch.toLowerCase() === value.toLowerCase();
        return (
          <Pressable
            key={swatch}
            onPress={() => onChange(swatch)}
            disabled={disabled}
            style={[styles.swatch, { backgroundColor: swatch }, on && { borderColor: colors.text }]}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={t('common.colorN', { n: i + 1 })}
            testID={`${testIDPrefix}Color_${swatch}`}
          >
            {on && <AppIcon icon={Tick02Icon} color="#FFFFFF" size={18} />}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.md },
  swatch: {
    width: 40,
    height: 40,
    borderRadius: BORDER_RADIUS.round,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
});
