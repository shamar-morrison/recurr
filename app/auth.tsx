import { LinearGradient } from 'expo-linear-gradient';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import {
  ArrowLeft01Icon,
  LockPasswordIcon,
  Mail01Icon,
  ViewIcon,
  ViewOffIcon,
} from '@hugeicons/core-free-icons';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/src/components/ui/Button';
import { GoogleLogo } from '@/src/components/ui/GoogleLogo';
import { AppIcon } from '@/src/components/ui/AppIcon';
import { BORDER_RADIUS, FIELD_TEXT, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { useAuth } from '@/src/features/auth/AuthProvider';
import { enterApp } from '@/src/features/auth/enterApp';
import { useBackHandler } from '@/src/hooks/useBackHandler';
import { DraftSummaryCard } from '@/src/features/onboarding/DraftSummaryCard';
import { t } from '@/src/i18n';
import { PRIVACY_URL, TERMS_URL } from '@/src/constants/brand';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function AuthScreen() {
  const { signInWithEmailPassword, signInWithGoogle, user, isReady, markOnboardingComplete } =
    useAuth();
  // Reached from onboarding: Back returns to it.
  const fromOnboarding = useLocalSearchParams<{ from?: string }>().from === 'onboarding';
  const { colors, isDark } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [workingMethod, setWorkingMethod] = useState<'email' | 'google' | null>(null);
  /** The way they last tried: its button keeps spinning once signed in, until the app opens. */
  const [lastMethod, setLastMethod] = useState<'email' | 'google' | null>(null);
  const busy = workingMethod ?? (user ? lastMethod : null);
  // Android's Back too: while signing in it does nothing.
  useBackHandler(Boolean(busy), () => {});

  // Signed in: onboarding is done on this phone, and the app opens.
  useEffect(() => {
    if (isReady && user) {
      void markOnboardingComplete();
      enterApp();
    }
  }, [isReady, user, markOnboardingComplete]);

  const handleGoogleSignIn = async () => {
    setWorkingMethod('google');
    setLastMethod('google');

    // Allow React to render the loading spinner before the native Google
    // sign-in sheet blocks the JS thread
    await new Promise((resolve) => requestAnimationFrame(resolve));

    try {
      await signInWithGoogle();
    } catch (e) {
      // Error handling is done in signInWithGoogle - just log here
      console.log('[auth screen] Google sign-in error:', e);
    } finally {
      setWorkingMethod(null);
    }
  };

  const handleEmailSignIn = async () => {
    const normalizedEmail = email.trim().toLowerCase();
    const hasPassword = password.trim().length > 0;

    if (!normalizedEmail || !hasPassword) {
      Alert.alert(t('auth.missingTitle'), t('auth.missingBody'));
      return;
    }

    if (!EMAIL_REGEX.test(normalizedEmail)) {
      Alert.alert(t('auth.invalidEmailTitle'), t('auth.invalidEmailBody'));
      return;
    }

    setWorkingMethod('email');
    setLastMethod('email');

    await new Promise((resolve) => requestAnimationFrame(resolve));

    try {
      await signInWithEmailPassword(normalizedEmail, password);
    } catch (e) {
      console.log('[auth screen] Email sign-in error:', e);
    } finally {
      setWorkingMethod(null);
    }
  };

  // Use different gradients for light/dark mode
  const gradientColors = isDark
    ? (['#0B1220', '#1a1a2e'] as const)
    : (['#FFFFFF', '#E0E7FF'] as const);

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={{ flex: 1 }}>
        <LinearGradient
          colors={gradientColors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <KeyboardAvoidingView
          style={styles.keyboardContainer}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <SafeAreaView style={styles.safeArea}>
            {fromOnboarding && (
              <View style={styles.topBar}>
                <Pressable
                  onPress={() => router.back()}
                  // Not mid-sign-in: leaving now would lose the step that opens the app.
                  disabled={Boolean(busy)}
                  style={[
                    styles.back,
                    { backgroundColor: colors.tertiaryBackground },
                    busy && styles.backDisabled,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={t('common.back')}
                  accessibilityState={{ disabled: Boolean(busy) }}
                  testID="authBack"
                >
                  <AppIcon icon={ArrowLeft01Icon} color={colors.text} size={20} />
                </Pressable>
              </View>
            )}
            <ScrollView
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.container}>
                <View style={styles.content}>
                  <View style={styles.header}>
                    <Image
                      source={require('@/assets/images/icon.png')}
                      style={styles.logo}
                      accessible={false}
                    />
                    <Text style={[styles.title, { color: colors.text }]}>{t('auth.welcome')}</Text>
                    <Text style={[styles.subtitle, { color: colors.secondaryText }]}>
                      {t('auth.subtitle')}
                    </Text>
                  </View>

                  <DraftSummaryCard />

                  <View style={styles.authSection}>
                    <View
                      style={[
                        styles.inputWrapper,
                        {
                          backgroundColor: colors.card,
                          borderColor: colors.border,
                        },
                      ]}
                    >
                      <AppIcon icon={Mail01Icon} color={colors.secondaryText} size={20} />
                      <TextInput
                        value={email}
                        onChangeText={setEmail}
                        placeholder={t('auth.email')}
                        placeholderTextColor={colors.secondaryText}
                        keyboardType="email-address"
                        autoCapitalize="none"
                        autoCorrect={false}
                        autoComplete="email"
                        textContentType="emailAddress"
                        style={[
                          styles.input,
                          {
                            color: colors.text,
                          },
                        ]}
                        editable={!busy}
                        returnKeyType="next"
                      />
                    </View>
                    <View
                      style={[
                        styles.passwordInputWrapper,
                        {
                          backgroundColor: colors.card,
                          borderColor: colors.border,
                        },
                      ]}
                    >
                      <AppIcon icon={LockPasswordIcon} color={colors.secondaryText} size={20} />
                      <TextInput
                        value={password}
                        onChangeText={setPassword}
                        placeholder={t('auth.password')}
                        placeholderTextColor={colors.secondaryText}
                        secureTextEntry={!isPasswordVisible}
                        autoCapitalize="none"
                        autoCorrect={false}
                        autoComplete="password"
                        textContentType="password"
                        style={[styles.passwordInput, { color: colors.text }]}
                        editable={!busy}
                        returnKeyType="done"
                        onSubmitEditing={() => {
                          void handleEmailSignIn();
                        }}
                      />
                      <Pressable
                        onPress={() => setIsPasswordVisible((prev) => !prev)}
                        disabled={Boolean(busy)}
                        accessibilityRole="button"
                        accessibilityLabel={
                          isPasswordVisible ? t('auth.hidePassword') : t('auth.showPassword')
                        }
                        hitSlop={8}
                        style={styles.passwordToggle}
                      >
                        {isPasswordVisible ? (
                          <AppIcon icon={ViewOffIcon} color={colors.secondaryText} size={20} />
                        ) : (
                          <AppIcon icon={ViewIcon} color={colors.secondaryText} size={20} />
                        )}
                      </Pressable>
                    </View>

                    <Button
                      title={t('auth.continueEmail')}
                      onPress={handleEmailSignIn}
                      loading={busy === 'email'}
                      testID="authEmailButton"
                      disabled={Boolean(busy)}
                      variant="primary"
                      size="md"
                      style={styles.button}
                    />

                    <View style={styles.dividerRow}>
                      <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
                      <Text style={[styles.dividerText, { color: colors.secondaryText }]}>
                        {t('auth.or')}
                      </Text>
                      <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
                    </View>

                    <Button
                      title={t('auth.continueGoogle')}
                      onPress={handleGoogleSignIn}
                      loading={busy === 'google'}
                      disabled={Boolean(busy)}
                      variant="secondary"
                      size="md"
                      icon={<GoogleLogo size={20} />}
                      style={[
                        styles.button,
                        styles.googleButton,
                        { backgroundColor: colors.card, borderColor: colors.border },
                      ]}
                      textStyle={[styles.googleButtonText, { color: colors.text }]}
                    />
                  </View>
                </View>

                <Text style={[styles.footer, { color: colors.secondaryText }]}>
                  {t('auth.agreeStart')}{' '}
                  <Text
                    style={{ textDecorationLine: 'underline' }}
                    onPress={() => Linking.openURL(TERMS_URL)}
                  >
                    {t('auth.terms')}
                  </Text>{' '}
                  {t('auth.and')}{' '}
                  <Text
                    style={{ textDecorationLine: 'underline' }}
                    onPress={() => Linking.openURL(PRIVACY_URL)}
                  >
                    {t('auth.privacy')}
                  </Text>
                  {t('auth.agreeEnd')}
                </Text>
              </View>
            </ScrollView>
          </SafeAreaView>
        </KeyboardAvoidingView>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  keyboardContainer: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  topBar: {
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.sm,
  },
  backDisabled: { opacity: 0.4 },
  back: {
    width: 40,
    height: 40,
    borderRadius: BORDER_RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    flexGrow: 1,
  },
  container: {
    flexGrow: 1,
    justifyContent: 'space-between',
    padding: SPACING.xxl,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    gap: 40,
  },
  authSection: {
    gap: SPACING.md,
  },
  header: {
    gap: SPACING.md,
    alignItems: 'center',
  },
  logo: {
    width: 72,
    height: 72,
    // The app icon's own rounding, as on a home screen.
    borderRadius: 18,
    marginBottom: SPACING.sm,
  },
  title: {
    fontSize: FONT_SIZE.hero,
    fontFamily: FONT_FAMILY.bold,
    letterSpacing: -1,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: FONT_SIZE.lg,
    lineHeight: 24,
    textAlign: 'center',
    maxWidth: 300,
  },
  input: {
    ...FIELD_TEXT,
    flex: 1,
    paddingVertical: SPACING.lg,
  },
  inputWrapper: {
    minHeight: 56,
    borderRadius: BORDER_RADIUS.control,
    paddingHorizontal: SPACING.lg,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  passwordInputWrapper: {
    minHeight: 56,
    borderRadius: BORDER_RADIUS.control,
    paddingLeft: SPACING.lg,
    paddingRight: SPACING.sm,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  passwordInput: {
    ...FIELD_TEXT,
    flex: 1,
    paddingVertical: SPACING.lg,
  },
  passwordToggle: {
    minWidth: 40,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    marginVertical: SPACING.xs,
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
  dividerText: {
    fontSize: FONT_SIZE.sm,
    fontFamily: FONT_FAMILY.semiBold,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  // As tall as the email and password fields above.
  button: {
    minHeight: 56,
    paddingVertical: 0,
  },
  googleButton: {
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  googleButtonText: {
    fontSize: FONT_SIZE.lg,
    fontFamily: FONT_FAMILY.semiBold,
  },
  footer: {
    paddingTop: SPACING.xxl,
    fontSize: FONT_SIZE.sm,
    textAlign: 'center',
    opacity: 0.6,
  },
});
