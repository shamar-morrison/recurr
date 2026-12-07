import * as Linking from 'expo-linking';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useRef, useState } from 'react';
import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppColors } from '@/constants/colors';
import { CurrencySelectorModal } from '@/src/components/CurrencySelectorModal';
import { DateFormatModal } from '@/src/components/DateFormatModal';
import { ThemeSelectorModal } from '@/src/components/ThemeSelectorModal';
import { getCurrencySymbol } from '@/src/constants/currencies';
import { DateFormatId, getDateFormatLabel } from '@/src/constants/dateFormats';
import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { ThemeMode, useTheme } from '@/src/context/ThemeContext';
import { useAuth } from '@/src/features/auth/AuthProvider';
import {
  loadStillUsingEnabled,
  saveStillUsingEnabled,
} from '@/src/features/stillUsing/useStillUsing';
import { accountDeletionService } from '@/src/features/auth/accountDeletionService';
import { clearLocalAccountData } from '@/src/features/auth/clearLocalAccountData';
import { exportData, ExportFormat, exportSession } from '@/src/features/export/exportService';
import { useNotificationStatus } from '@/src/features/notifications/useNotificationStatus';
import { consumePurchaseForTesting } from '@/src/features/monetization/iapService';
import { listForBackup } from '@/src/features/subscriptions/subscriptionsRepo';
import { useCalendarExport } from '@/src/features/calendar/useCalendarExport';
import { useAppLock } from '@/src/features/appLock/AppLockProvider';
import { digestSummary } from '@/src/features/digest/digestLabels';
import {
  ArrowRight01Icon,
  Calendar03Icon,
  CalendarCheckIn01Icon,
  CoinsIcon,
  CrownIcon,
  CubeIcon,
  Delete02Icon,
  Download01Icon,
  GridIcon,
  InformationCircleIcon,
  LockIcon,
  Invoice01Icon,
  Logout01Icon,
  MessageCircleMoreIcon,
  PaletteIcon,
  TranslateIcon,
  RotateCcwIcon,
  Share01Icon,
  StarIcon,
  Tag01Icon,
  Wallet01Icon,
  HelpCircleIcon,
} from '@hugeicons/core-free-icons';
import { WarningDot } from '@/src/components/ui/WarningDot';
import { AppIcon } from '@/src/components/ui/AppIcon';
import { useQueryClient } from '@tanstack/react-query';
import { t } from '@/src/i18n';
import { openLanguageSettings } from '@/src/i18n/openLanguageSettings';

interface SettingRowProps {
  icon: React.ReactNode;
  iconColor: string;
  iconBg: string;
  label: string;
  value?: string;
  isSwitch?: boolean;
  switchValue?: boolean;
  onSwitchChange?: (val: boolean) => void;
  onPress?: () => void;
  showChevron?: boolean;
  showWarning?: boolean;
  colors: ReturnType<typeof useTheme>['colors'];
}

const SUPPORT_EMAIL = 'shamar.morrison2000@gmail.com';

function SettingRow({
  icon,
  iconColor,
  iconBg,
  label,
  value,
  isSwitch,
  switchValue,
  onSwitchChange,
  onPress,
  showChevron = true,
  showWarning = false,
  colors,
}: SettingRowProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={isSwitch}
      style={[styles.row, { backgroundColor: colors.card }]}
    >
      <View style={[styles.iconContainer, { backgroundColor: iconBg }]}>
        {React.cloneElement(icon as React.ReactElement<{ size?: number; color?: string }>, {
          size: 20,
          color: iconColor,
        })}
      </View>

      <Text style={[styles.rowLabel, { color: colors.text }]} numberOfLines={2}>
        {label}
      </Text>

      {isSwitch ? (
        <Switch
          value={switchValue}
          onValueChange={onSwitchChange}
          trackColor={{ false: colors.border, true: colors.primary }}
          thumbColor={colors.card}
        />
      ) : (
        <View style={styles.rowRight}>
          {showWarning && (
            <View style={styles.warningDot}>
              <WarningDot testID={`${label}Warning`} />
            </View>
          )}
          {value && (
            <Text style={[styles.rowValue, { color: colors.secondaryText }]} numberOfLines={1}>
              {value}
            </Text>
          )}
          {showChevron && (
            <AppIcon icon={ArrowRight01Icon} size={20} color={colors.secondaryText} />
          )}
        </View>
      )}
    </Pressable>
  );
}

export default function SettingsScreen() {
  const {
    user,
    isPremium,
    signOutUser,
    settings,
    setReminderDays,
    setCurrency,
    setDateFormat,
    resetPremiumForTesting,
  } = useAuth();

  const { themeMode, setThemeMode, colors } = useTheme();

  const [currencyModalVisible, setCurrencyModalVisible] = useState(false);
  const [dateFormatModalVisible, setDateFormatModalVisible] = useState(false);
  const [themeModalVisible, setThemeModalVisible] = useState(false);
  const [isResettingPurchase, setIsResettingPurchase] = useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  // Null until read, so the switch doesn't flick from on to off.
  const [stillUsingOn, setStillUsingOn] = useState<boolean | null>(null);
  // Read whenever Settings comes into view, so it always shows what home uses.
  // A tap while that read is pending wins over the value it returns.
  const stillUsingTaps = useRef(0);
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      const taps = stillUsingTaps.current;
      void loadStillUsingEnabled().then(
        (on) => !cancelled && taps === stillUsingTaps.current && setStillUsingOn(on)
      );
      return () => {
        cancelled = true;
      };
    }, [])
  );
  const toggleStillUsing = (on: boolean) => {
    stillUsingTaps.current++;
    setStillUsingOn(on);
    // No rollback: a failed save just isn't remembered, and the stored value is
    // read again when Settings comes back (a rollback could undo a later tap).
    saveStillUsingEnabled(on).catch(() => {});
  };
  const queryClient = useQueryClient();

  const notificationsEnabled = useNotificationStatus();
  const showNotificationWarning = notificationsEnabled === false;
  const profileName = user?.displayName?.trim() || user?.email || t('settings.user');
  const profileInitial = profileName[0]?.toUpperCase() || 'U';

  const getThemeLabel = (mode: ThemeMode): string => {
    switch (mode) {
      case 'light':
        return t('settings.themeLight');
      case 'dark':
        return t('settings.themeDark');
      case 'system':
        return t('settings.themeSystem');
    }
  };

  const billingRemindersEnabled = settings.remindDaysBeforeBilling > 0;
  const toggleBillingReminders = (val: boolean) => {
    setReminderDays(val ? 1 : 0);
  };

  const handleCurrencySelect = (currencyCode: string) => {
    setCurrencyModalVisible(false);
    // Defer state update to prevent Android crash when modal closes
    setTimeout(() => setCurrency(currencyCode), 500);
  };

  const handleDateFormatSelect = (format: DateFormatId) => {
    setDateFormatModalVisible(false);
    setTimeout(() => setDateFormat(format), 500);
  };

  const handleRateUs = async () => {
    const playStoreUrl = 'market://details?id=com.horizon.recurr';
    const webUrl = 'https://play.google.com/store/apps/details?id=com.horizon.recurr';
    try {
      const supported = await Linking.canOpenURL(playStoreUrl);
      if (supported) {
        await Linking.openURL(playStoreUrl);
      } else {
        await Linking.openURL(webUrl);
      }
    } catch (error) {
      console.error('Failed to open Play Store:', error);
      Alert.alert(t('common.error'), t('settings.playStoreFailed'));
    }
  };

  const handleContactSupport = async () => {
    const emailUrl = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(t('settings.supportSubject'))}`;
    try {
      await Linking.openURL(emailUrl);
    } catch (error) {
      console.error('Failed to open email:', error);
      Alert.alert(t('common.error'), t('settings.emailFailed', { email: SUPPORT_EMAIL }));
    }
  };

  const handleOtherApps = async () => {
    const developerUrl = 'market://dev?id=HorizonHuntxr';
    const webUrl = 'https://play.google.com/store/apps/developer?id=HorizonHuntxr&hl=en';
    try {
      const supported = await Linking.canOpenURL(developerUrl);
      if (supported) {
        await Linking.openURL(developerUrl);
      } else {
        await Linking.openURL(webUrl);
      }
    } catch (error) {
      console.error('Failed to open developer page:', error);
      Alert.alert(t('common.error'), t('settings.playStoreFailed'));
    }
  };

  const handleShareApp = async () => {
    try {
      await Share.share({
        message: t('settings.shareMessage', {
          url: 'https://play.google.com/store/apps/details?id=com.horizon.recurr',
        }),
      });
    } catch (error) {
      console.error('Failed to share:', error);
    }
  };

  const handleSignOut = () => {
    Alert.alert(t('settings.logOut'), t('settings.logOutConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('settings.logOut'),
        style: 'destructive',
        onPress: async () => {
          try {
            await signOutUser();
            router.replace('/auth');
          } catch (error) {
            console.error('Sign out failed:', error);
            Alert.alert(t('settings.signOutFailed'), t('settings.signOutFailedBody'), [
              { text: t('common.ok') },
            ]);
          }
        },
      },
    ]);
  };

  const executeDeleteAccount = async () => {
    if (!user?.uid || isDeletingAccount) {
      return;
    }

    setIsDeletingAccount(true);

    try {
      // 1. Remote wipe via callable function (Firestore tree + purchase_tokens + Auth user)
      await accountDeletionService.deleteAccount();

      // 2. Local wipe (best-effort: AsyncStorage caches + notifications)
      try {
        await clearLocalAccountData(user.uid);
      } catch (cleanupError) {
        console.warn(
          '[settings] Failed to clear local account data after remote deletion:',
          cleanupError
        );
      }

      // 3. Drop in-memory query caches for the deleted account
      try {
        queryClient.clear();
      } catch (cacheError) {
        console.warn('[settings] Failed to clear query cache after account deletion:', cacheError);
      }

      // 4. Sign out (Auth user is already deleted server-side)
      try {
        await signOutUser();
      } catch (signOutError) {
        console.warn('[settings] Failed to sign out after account deletion:', signOutError);
      }

      router.replace('/auth');
    } catch (error) {
      console.error('[settings] Failed to delete account:', error);
      Alert.alert(t('settings.deleteFailed'), t('settings.deleteFailedBody'), [
        { text: t('common.ok') },
      ]);
    } finally {
      setIsDeletingAccount(false);
    }
  };

  const handleDeleteAccount = () => {
    if (!user?.uid || isDeletingAccount) {
      return;
    }

    Alert.alert(
      t('settings.deleteTitle'),
      isPremium ? t('settings.deleteBodyPremium') : t('settings.deleteBody'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.continue'),
          style: 'destructive',
          onPress: () => {
            Alert.alert(t('settings.deleteConfirmTitle'), t('settings.deleteConfirmBody'), [
              { text: t('common.cancel'), style: 'cancel' },
              {
                text: t('settings.deleteAccount'),
                style: 'destructive',
                onPress: () => {
                  void executeDeleteAccount();
                },
              },
            ]);
          },
        },
      ]
    );
  };

  // [DEV ONLY] Reset purchase for testing
  const handleResetPurchase = () => {
    if (!__DEV__) return;

    Alert.alert(
      'Reset Purchase (DEV)',
      'This will consume your premium purchase (allowing re-purchase) and reset your premium status. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: async () => {
            setIsResettingPurchase(true);
            try {
              // 1. Consume the purchase so it can be bought again
              await consumePurchaseForTesting();

              // 2. Reset premium status in Firestore
              await resetPremiumForTesting();

              Alert.alert('Success', 'Purchase reset. You can now test the purchase flow again.');
            } catch (error) {
              console.error('Failed to reset purchase:', error);
              Alert.alert('Error', (error as Error).message || 'Failed to reset purchase.');
            } finally {
              setIsResettingPurchase(false);
            }
          },
        },
      ]
    );
  };

  const exportCalendar = useCalendarExport();
  const appLock = useAppLock();

  const handleExportData = () => {
    // Check if user is premium
    if (!isPremium) {
      router.push('/paywall');
      return;
    }

    // Show format selection alert
    Alert.alert(t('settings.exportTitle'), t('settings.exportChoose'), [
      {
        text: t('settings.exportCsv'),
        onPress: () => showArchivedAlert('csv'),
      },
      {
        text: t('settings.exportMarkdown'),
        onPress: () => showArchivedAlert('markdown'),
      },
      { text: t('common.cancel'), style: 'cancel' },
    ]);
  };

  const showArchivedAlert = (format: ExportFormat) => {
    Alert.alert(t('settings.includeArchivedTitle'), t('settings.includeArchivedBody'), [
      {
        text: t('settings.activeOnly'),
        onPress: () => performExport(format, false),
      },
      {
        text: t('settings.includeArchived'),
        onPress: () => performExport(format, true),
      },
      { text: t('common.cancel'), style: 'cancel' },
    ]);
  };

  const performExport = async (format: ExportFormat, includeArchived: boolean) => {
    if (!user) return;
    // Signing out while this runs cancels it (see clearExportCache).
    const started = exportSession();
    try {
      const subscriptions = await listForBackup(user.uid);
      if (!subscriptions || subscriptions.length === 0) {
        Alert.alert(t('settings.noData'), t('settings.noDataBody'));
        return;
      }

      // Check filtered count based on archive preference
      const filteredCount = includeArchived
        ? subscriptions.length
        : subscriptions.filter((sub) => !sub.isArchived).length;

      if (filteredCount === 0) {
        Alert.alert(t('settings.noData'), t('settings.noActiveData'));
        return;
      }

      await exportData(subscriptions, format, includeArchived, settings.dateFormat, started);
    } catch (error) {
      console.error('Export failed:', error);
      Alert.alert(t('settings.exportFailed'), t('settings.exportFailedBody'));
    }
  };

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
      edges={['top']}
    >
      {/* Header */}
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>{t('settings.title')}</Text>
        <Text style={[styles.headerSubtitle, { color: colors.secondaryText }]}>
          {t('settings.subtitle')}
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Account Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.secondaryText }]}>
            {t('settings.sectionAccount')}
          </Text>
          <View style={[styles.card, { backgroundColor: colors.card }]}>
            {/* Profile Row */}
            <View style={styles.profileRow}>
              <View style={styles.profileLeft}>
                {user?.photoURL ? (
                  <Image source={{ uri: user.photoURL }} style={styles.avatar} />
                ) : (
                  <View style={styles.avatarPlaceholder}>
                    <Text style={styles.avatarInitial}>{profileInitial}</Text>
                  </View>
                )}
                <View>
                  <Text style={[styles.profileName, { color: colors.text }]}>{profileName}</Text>
                  <Text style={[styles.profilePlan, { color: colors.secondaryText }]}>
                    {isPremium ? t('settings.premiumAccount') : t('settings.personalAccount')}
                  </Text>
                </View>
              </View>
            </View>

            {!isPremium && (
              <>
                <View style={[styles.divider, { backgroundColor: colors.border }]} />
                <SettingRow
                  colors={colors}
                  icon={<AppIcon icon={CrownIcon} fill="#D97706" />}
                  iconColor="#D97706"
                  iconBg="#FEF3C7"
                  label={t('settings.upgrade')}
                  onPress={() => router.push('/paywall')}
                />
              </>
            )}

            {/* DEV ONLY: Reset purchase for testing */}
            {__DEV__ && isPremium && (
              <>
                <View style={[styles.divider, { backgroundColor: colors.border }]} />
                <SettingRow
                  colors={colors}
                  icon={<AppIcon icon={RotateCcwIcon} />}
                  iconColor="#EF4444"
                  iconBg="#FEE2E2"
                  label={isResettingPurchase ? 'Resetting...' : 'Reset Purchase (DEV)'}
                  onPress={handleResetPurchase}
                />
              </>
            )}
          </View>
        </View>

        {/* Notifications Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.secondaryText }]}>
            {t('settings.sectionNotifications')}
          </Text>
          <View style={[styles.card, { backgroundColor: colors.card }]}>
            <SettingRow
              colors={colors}
              icon={<AppIcon icon={Invoice01Icon} />}
              iconColor="#A855F7"
              iconBg="#F3E8FF"
              label={t('settings.billingReminders')}
              showWarning={showNotificationWarning}
              onPress={() => router.push('/reminders')}
            />
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <SettingRow
              colors={colors}
              icon={<AppIcon icon={CalendarCheckIn01Icon} />}
              iconColor="#A855F7"
              iconBg="#F3E8FF"
              label={t('settings.weeklySummary')}
              value={digestSummary(settings.weeklyDigest)}
              onPress={() => router.push('/weekly-digest')}
            />
          </View>
        </View>

        {/* Preferences Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.secondaryText }]}>
            {t('settings.sectionPreferences')}
          </Text>
          <View style={[styles.card, { backgroundColor: colors.card }]}>
            <SettingRow
              colors={colors}
              icon={<AppIcon icon={CoinsIcon} />}
              iconColor="#10B981"
              iconBg="#D1FAE5"
              label={t('settings.defaultCurrency')}
              value={`${settings.currency} (${getCurrencySymbol(settings.currency)})`}
              onPress={() => setCurrencyModalVisible(true)}
            />

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            <SettingRow
              colors={colors}
              icon={<AppIcon icon={Calendar03Icon} />}
              iconColor="#6366F1"
              iconBg="#E0E7FF"
              label={t('settings.dateFormat')}
              value={getDateFormatLabel(settings.dateFormat)}
              onPress={() => setDateFormatModalVisible(true)}
            />

            {stillUsingOn !== null && (
              <>
                <View style={[styles.divider, { backgroundColor: colors.border }]} />
                <SettingRow
                  colors={colors}
                  icon={<AppIcon icon={HelpCircleIcon} />}
                  iconColor="#0EA5E9"
                  iconBg="#E0F2FE"
                  label={t('settings.stillUsing')}
                  isSwitch
                  switchValue={stillUsingOn}
                  onSwitchChange={toggleStillUsing}
                />
              </>
            )}

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            <SettingRow
              colors={colors}
              icon={<AppIcon icon={TranslateIcon} />}
              iconColor="#14B8A6"
              iconBg="#CCFBF1"
              label={t('settings.language')}
              value={t('settings.languageName')}
              onPress={openLanguageSettings}
            />

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            <SettingRow
              colors={colors}
              icon={<AppIcon icon={PaletteIcon} />}
              iconColor="#8B5CF6"
              iconBg="#EDE9FE"
              label={t('settings.theme')}
              value={getThemeLabel(themeMode)}
              onPress={() => setThemeModalVisible(true)}
            />

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            <SettingRow
              colors={colors}
              icon={<AppIcon icon={Tag01Icon} />}
              iconColor="#EC4899"
              iconBg="#FCE7F3"
              label={t('settings.manageCategories')}
              onPress={() => router.push('/categories')}
            />

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            <SettingRow
              colors={colors}
              icon={<AppIcon icon={Wallet01Icon} />}
              iconColor="#F59E0B"
              iconBg="#FEF3C7"
              label={t('settings.budgets')}
              onPress={() => router.push('/budgets')}
            />

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            <SettingRow
              colors={colors}
              icon={<AppIcon icon={CubeIcon} />}
              iconColor="#14B8A6"
              iconBg="#CCFBF1"
              label={t('settings.manageServices')}
              onPress={() => router.push('/services')}
            />
          </View>
        </View>

        {/* Security Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.secondaryText }]}>
            {t('settings.sectionSecurity')}
          </Text>
          <View style={[styles.card, { backgroundColor: colors.card }]}>
            <SettingRow
              colors={colors}
              icon={<AppIcon icon={LockIcon} />}
              iconColor="#4F46E5"
              iconBg="#E0E7FF"
              label={t('settings.appLock')}
              value={appLock.settings?.enabled ? t('settings.on') : t('settings.off')}
              onPress={() => router.push('/app-lock')}
            />
          </View>
        </View>

        {/* Data Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.secondaryText }]}>
            {t('settings.sectionData')}
          </Text>
          <View style={[styles.card, { backgroundColor: colors.card }]}>
            <SettingRow
              colors={colors}
              icon={<AppIcon icon={Download01Icon} />}
              iconColor="#059669"
              iconBg="#D1FAE5"
              label={t('settings.exportData')}
              onPress={handleExportData}
            />
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <SettingRow
              colors={colors}
              icon={<AppIcon icon={Calendar03Icon} />}
              iconColor="#059669"
              iconBg="#D1FAE5"
              label={t('settings.addToCalendar')}
              onPress={exportCalendar}
            />
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <SettingRow
              colors={colors}
              icon={<AppIcon icon={RotateCcwIcon} />}
              iconColor="#059669"
              iconBg="#D1FAE5"
              label={t('settings.import')}
              onPress={() => router.push('/import-subscriptions')}
            />
          </View>
        </View>

        {/* Information Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.secondaryText }]}>
            {t('settings.sectionInformation')}
          </Text>
          <View style={[styles.card, { backgroundColor: colors.card }]}>
            <SettingRow
              colors={colors}
              icon={<AppIcon icon={StarIcon} fill="#F59E0B" />}
              iconColor="#F59E0B"
              iconBg="#FEF3C7"
              label={t('settings.rateUs')}
              onPress={handleRateUs}
            />

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            <SettingRow
              colors={colors}
              icon={<AppIcon icon={MessageCircleMoreIcon} />}
              iconColor="#06B6D4"
              iconBg="#CFFAFE"
              label={t('settings.contactSupport')}
              onPress={handleContactSupport}
            />

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            <SettingRow
              colors={colors}
              icon={<AppIcon icon={GridIcon} />}
              iconColor="#8B5CF6"
              iconBg="#EDE9FE"
              label={t('settings.otherApps')}
              onPress={handleOtherApps}
            />

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            <SettingRow
              colors={colors}
              icon={<AppIcon icon={Share01Icon} />}
              iconColor="#EC4899"
              iconBg="#FCE7F3"
              label={t('settings.shareApp')}
              onPress={handleShareApp}
            />

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            <SettingRow
              colors={colors}
              icon={<AppIcon icon={InformationCircleIcon} />}
              iconColor="#6366F1"
              iconBg="#E0E7FF"
              label={t('settings.about')}
              onPress={() => router.push('/about')}
            />
          </View>
        </View>

        {/* Danger Zone */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.secondaryText }]}>
            {t('settings.sectionDanger')}
          </Text>
          <Pressable
            onPress={handleDeleteAccount}
            disabled={isDeletingAccount}
            style={[styles.logoutCard, isDeletingAccount && styles.disabledCard]}
          >
            <View style={styles.logoutIconContainer}>
              <AppIcon icon={Delete02Icon} size={20} color={AppColors.negative} />
            </View>
            <Text style={styles.logoutText}>
              {isDeletingAccount ? t('settings.deletingAccount') : t('settings.deleteAccount')}
            </Text>
          </Pressable>
        </View>

        {/* Sign Out */}
        <View style={styles.section}>
          <Pressable onPress={handleSignOut} style={styles.logoutCard}>
            <View style={styles.logoutIconContainer}>
              <AppIcon icon={Logout01Icon} size={20} color={AppColors.negative} />
            </View>
            <Text style={styles.logoutText}>{t('settings.logOut')}</Text>
          </Pressable>
        </View>
      </ScrollView>

      <CurrencySelectorModal
        visible={currencyModalVisible}
        selectedCurrency={settings.currency}
        onSelect={handleCurrencySelect}
        onClose={() => setCurrencyModalVisible(false)}
      />

      <DateFormatModal
        visible={dateFormatModalVisible}
        selectedFormat={settings.dateFormat}
        onSelect={handleDateFormatSelect}
        onClose={() => setDateFormatModalVisible(false)}
      />

      <ThemeSelectorModal
        visible={themeModalVisible}
        selectedTheme={themeMode}
        onSelect={setThemeMode}
        onClose={() => setThemeModalVisible(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: AppColors.background,
  },
  header: {
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.md,
  },
  headerTitle: {
    fontSize: FONT_SIZE.xxl,
    fontFamily: FONT_FAMILY.bold,
    color: AppColors.text,
    letterSpacing: -0.4,
  },
  headerSubtitle: {
    fontSize: FONT_SIZE.md,
    fontFamily: FONT_FAMILY.medium,
    color: AppColors.secondaryText,
    marginTop: 2,
  },
  scrollContent: {
    padding: SPACING.xl,
    paddingBottom: 40,
  },
  section: {
    marginBottom: SPACING.xxl,
  },
  sectionTitle: {
    fontSize: FONT_SIZE.md,
    fontFamily: FONT_FAMILY.semiBold,
    color: AppColors.secondaryText,
    marginLeft: SPACING.xs,
    marginBottom: SPACING.sm,
    letterSpacing: 0.5,
  },
  card: {
    backgroundColor: AppColors.card,
    borderRadius: BORDER_RADIUS.surface,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.lg,
    paddingHorizontal: SPACING.lg,
    backgroundColor: AppColors.card,
  },
  iconContainer: {
    width: 36,
    height: 36,
    borderRadius: BORDER_RADIUS.round,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.md,
  },
  rowLabel: {
    flex: 1,
    fontSize: FONT_SIZE.lg,
    fontFamily: FONT_FAMILY.medium,
    color: AppColors.text,
  },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: SPACING.sm,
  },
  rowValue: {
    fontSize: FONT_SIZE.lg,
    color: AppColors.secondaryText,
    marginRight: 6,
    maxWidth: 160,
  },
  warningDot: {
    marginRight: 6,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: AppColors.border,
    marginLeft: 64,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: SPACING.lg,
    paddingHorizontal: SPACING.lg,
  },
  profileLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: BORDER_RADIUS.round,
    marginRight: SPACING.md,
  },
  avatarPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: BORDER_RADIUS.round,
    backgroundColor: AppColors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.md,
  },
  avatarInitial: {
    fontSize: FONT_SIZE.xxl,
    fontFamily: FONT_FAMILY.bold,
    color: AppColors.secondaryText,
  },
  profileName: {
    fontSize: FONT_SIZE.xl,
    fontFamily: FONT_FAMILY.semiBold,
    color: AppColors.text,
  },
  profilePlan: {
    fontSize: FONT_SIZE.md,
    color: AppColors.secondaryText,
  },
  logoutCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: BORDER_RADIUS.surface,
    paddingVertical: SPACING.lg,
    paddingHorizontal: SPACING.lg,
    backgroundColor: 'rgba(255,68,56,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,68,56,0.15)',
  },
  logoutIconContainer: {
    width: 36,
    height: 36,
    borderRadius: BORDER_RADIUS.round,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.md,
    backgroundColor: 'rgba(255,68,56,0.12)',
  },
  logoutText: {
    fontSize: FONT_SIZE.lg,
    fontFamily: FONT_FAMILY.semiBold,
    color: AppColors.negative,
  },
  disabledCard: {
    opacity: 0.6,
  },
});
