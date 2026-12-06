import { LockIcon } from '@hugeicons/core-free-icons';
import React, { useEffect, useRef, useState } from 'react';
import { AppState, Modal, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/src/components/ui/AppIcon';
import { Button } from '@/src/components/ui/Button';
import { FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { useAppLock } from './AppLockProvider';
import { unlockMethodName } from './deviceAuth';
import { t } from '@/src/i18n';

/**
 * Covers the whole app, native modals included, while it is locked, while
 * the lock setting loads, and (iOS) while the app switcher takes its snapshot.
 */
export function AppLockGate() {
  const { colors } = useTheme();
  const { locked, covered, blocking, message, unlock } = useAppLock();
  const [method, setMethod] = useState(() => t('appLock.methodPasscode'));
  // Prompt once each time the app locks; after a cancel, wait for the button.
  const prompted = useRef(false);

  useEffect(() => {
    if (!locked) {
      prompted.current = false;
      return;
    }
    void unlockMethodName().then(setMethod);
    const prompt = () => {
      if (prompted.current || AppState.currentState !== 'active') return;
      prompted.current = true;
      void unlock();
    };
    prompt();
    const sub = AppState.addEventListener('change', (state) => state === 'active' && prompt());
    return () => sub.remove();
  }, [locked, unlock]);

  return (
    <Modal
      visible={locked || covered || blocking}
      animationType="none"
      transparent={false}
      statusBarTranslucent
      onRequestClose={() => {}}
    >
      <View
        style={[styles.container, { backgroundColor: colors.background }]}
        testID={locked ? 'appLockScreen' : 'appLockCover'}
      >
        {locked && (
          <>
            <View style={[styles.badge, { backgroundColor: colors.badgeBackground }]}>
              <AppIcon icon={LockIcon} color={colors.tint} size={36} />
            </View>
            <Text style={[styles.title, { color: colors.text }]}>{t('appLock.locked')}</Text>
            <Text style={[styles.subtitle, { color: colors.secondaryText }]}>
              {message ?? t('appLock.useMethod', { method })}
            </Text>
            <Button
              title={
                method === t('appLock.methodPasscode')
                  ? t('appLock.unlock')
                  : t('appLock.unlockWith', { method })
              }
              onPress={() => void unlock()}
              testID="appLockUnlock"
            />
          </>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xxl,
    gap: SPACING.lg,
  },
  badge: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: FONT_SIZE.xxl, fontFamily: FONT_FAMILY.bold },
  subtitle: {
    fontSize: FONT_SIZE.md,
    fontFamily: FONT_FAMILY.medium,
    textAlign: 'center',
    marginBottom: SPACING.sm,
  },
});
