import { router, Stack, useLocalSearchParams } from 'expo-router';
import { ArrowDown01Icon, ArrowLeft01Icon } from '@hugeicons/core-free-icons';
import React, { useCallback, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { CurrencySelectorModal } from '@/src/components/CurrencySelectorModal';
import { FrequencySelectorModal } from '@/src/components/FrequencySelectorModal';
import { ServiceLogo } from '@/src/components/ServiceLogo';
import { ServiceSelection, ServiceSelectorModal } from '@/src/components/ServiceSelectorModal';
import { DuplicateNotice } from '@/src/features/duplicates/DuplicateNotice';
import { FormSection } from '@/src/components/ui/FormSection';
import { AppIcon } from '@/src/components/ui/AppIcon';
import { formatDate as formatDateUtil } from '@/src/constants/dateFormats';
import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { useAuth } from '@/src/features/auth/AuthProvider';
import {
  cancelNotification,
  snoozeFitsTrial,
} from '@/src/features/notifications/notificationService';
import {
  BillingDatesSection,
  CategoryField,
  EditorActionButtons,
  EditorLoadingState,
  EditorNotFoundState,
  PaymentMethodField,
  ReminderSection,
  TrialSection,
  SplitSection,
} from '@/src/features/subscriptions/components';
import {
  PriceChangeDecision,
  PriceChangeModal,
} from '@/src/features/subscriptions/components/PriceChangeModal';
import { applyPriceChange, correctionStartDate } from '@/src/features/subscriptions/priceHistory';
import { getSubscription, listSubscriptions } from '@/src/features/subscriptions/subscriptionsRepo';
import { saveWithEditorReminder } from '@/src/features/notifications/saveWithEditorReminder';
import { useSubscriptionsQuery } from '@/src/features/subscriptions/subscriptionsHooks';
import { categoryKeyResolver, NO_BUDGETS } from '@/src/features/budgets/budgets';
import {
  budgetWarningMessage,
  loadSubscriptionsForBudgetCheck,
  projectBudgetWarnings,
} from '@/src/features/budgets/editorBudget';
import { useSingleFlight } from '@/src/hooks/useSingleFlight';
import { useEditorTransition } from '@/src/hooks/useEditorTransition';
import { useNearViewport } from '@/src/hooks/useNearViewport';
import { confirmAsync } from '@/src/utils/confirm';
import { useCategories, useSubscriptionForm } from '@/src/features/subscriptions/hooks';
import {
  buildSubscriptionPayload,
  PreservedSnooze,
  resolvePreservedSnooze,
} from '@/src/features/subscriptions/subscriptionsUtils';
import {
  BillingCycle,
  PaymentMethod,
  ReminderDays,
  PriceHistoryEntry,
  ReminderHour,
  Subscription,
} from '@/src/features/subscriptions/types';
import { formatMoney } from '@/src/utils/formatMoney';
import { t } from '@/src/i18n';
import { priceWithShare, shareOf } from '@/src/features/subscriptions/split';
import { cycleLabel } from '@/src/i18n/labels';

type RouteParams = {
  id?: string;
};

export default function SubscriptionEditorScreen() {
  const sectionsReady = useEditorTransition();
  const lowerFields = useNearViewport();
  const loggedLayout = useRef(false);
  const params = useLocalSearchParams<RouteParams>();
  const editingId = typeof params.id === 'string' ? params.id : undefined;

  const { settings, isPremium } = useAuth();
  const queryClient = useQueryClient();
  const allSubscriptions = useSubscriptionsQuery().data;
  const { colors } = useTheme();

  // Use the form hook for state management
  const form = useSubscriptionForm({ editingId });
  // Save and Pause/Resume await questions and a budget check before their
  // buttons disable, so guard against a double tap starting them twice
  // (which could create two new subscriptions).
  const runExclusive = useSingleFlight();

  // Modal visibility states
  const [showServiceModal, setShowServiceModal] = useState(false);
  const [showCurrencyModal, setShowCurrencyModal] = useState(false);
  const [showFrequencyModal, setShowFrequencyModal] = useState(false);
  const [showPaymentMethodModal, setShowPaymentMethodModal] = useState(false);
  const [showReminderModal, setShowReminderModal] = useState(false);
  const [showReminderTimeModal, setShowReminderTimeModal] = useState(false);

  // Processing action state
  const [processingAction, setProcessingAction] = useState<'save' | 'pause' | 'delete' | null>(
    null
  );

  const formatDate = useCallback(
    (date: Date) => formatDateUtil(date, settings.dateFormat),
    [settings.dateFormat]
  );

  const {
    allCategories,
    customCategories,
    addCategory,
    isLoading: isLoadingCategories,
    isError: isCategoriesError,
  } = useCategories();

  // Handlers
  const handleServiceSelect = useCallback(
    (service: ServiceSelection) => {
      form.handleServiceSelect(service);
      setShowServiceModal(false);
    },
    [form]
  );

  const handleCurrencySelect = useCallback(
    (currencyCode: string) => {
      form.handleCurrencySelect(currencyCode);
      setShowCurrencyModal(false);
    },
    [form]
  );

  const handleFrequencySelect = useCallback(
    (frequency: BillingCycle) => {
      form.setBillingCycle(frequency);
      setShowFrequencyModal(false);
    },
    [form]
  );

  const handlePaymentMethodChange = useCallback(
    (method: PaymentMethod) => {
      form.setPaymentMethod(method);
      setShowPaymentMethodModal(false);
    },
    [form]
  );

  const handleReminderDaysChange = useCallback(
    (days: ReminderDays) => {
      form.setReminderDays(days);
      setShowReminderModal(false);
    },
    [form]
  );

  const handleReminderHourChange = useCallback(
    (hour: ReminderHour) => {
      form.setReminderHour(hour);
      setShowReminderTimeModal(false);
    },
    [form]
  );

  /**
   * Computes the effective billing day based on billing cycle.
   * For one-time subscriptions, uses the start date's day of month.
   */
  const getEffectiveBillingDay = useCallback(
    (billingCycle: BillingCycle, startDate: Date, billingDay: number) => {
      return billingCycle === 'One-Time' ? startDate.getDate() : billingDay;
    },
    []
  );

  const persistEdit = useCallback(
    async (save: () => Promise<Subscription>, refresh: boolean) => {
      const { saved, reminder } = await saveWithEditorReminder(save, refresh);
      if (reminder === 'updated') {
        void queryClient.invalidateQueries({ queryKey: ['subscriptions', saved.userId] });
        void queryClient.invalidateQueries({ queryKey: ['subscription', saved.userId, saved.id] });
      } else if (reminder === 'failed') {
        Alert.alert(t('editor.reminderIssueTitle'), t('editor.reminderIssueBody'));
      }
    },
    [queryClient]
  );

  // "Did the price change?" is asked as a promise so both save paths can
  // await the answer (null = cancelled).
  const [priceQuestion, setPriceQuestion] = useState<{
    resolve: (decision: PriceChangeDecision | null) => void;
  } | null>(null);
  const askPriceChange = useCallback(
    () => new Promise<PriceChangeDecision | null>((resolve) => setPriceQuestion({ resolve })),
    []
  );
  const answerPriceQuestion = useCallback(
    (decision: PriceChangeDecision | null) => {
      priceQuestion?.resolve(decision);
      setPriceQuestion(null);
    },
    [priceQuestion]
  );

  /**
   * Work out the price history to save for a new price on an existing
   * subscription. undefined = keep the history as is (no change, a
   * correction, or nothing to protect); false = the user cancelled.
   */
  const resolvePriceHistory = useCallback(async (): Promise<
    PriceHistoryEntry[] | undefined | false
  > => {
    if (!form.priceChanged || !form.priceChangeOptions?.shouldAsk || !form.priceChangeSchedule) {
      return undefined;
    }
    const decision = await askPriceChange();
    if (!decision) return false;
    if (decision.kind === 'correction') return undefined;
    const history = applyPriceChange(form.priceChangeSchedule, decision.effectiveFrom);
    if (!history) {
      Alert.alert(t('editor.checkDateTitle'), t('editor.checkDateBody'));
      return false;
    }
    return history;
  }, [askPriceChange, form.priceChangeOptions, form.priceChangeSchedule, form.priceChanged]);

  /** The subscription as the form would save it (for the budget check). */
  const projectFormSubscription = useCallback(
    (status: Subscription['status']): Subscription => {
      const now = Date.now();
      const base: Subscription = form.existing ?? {
        id: '',
        userId: form.userId,
        serviceName: '',
        category: form.category,
        amount: 0,
        currency: form.currency,
        billingCycle: form.billingCycle,
        billingDay: form.billingDay,
        status: 'Active',
        createdAt: now,
        updatedAt: now,
      };
      return {
        ...base,
        category: form.category,
        amount: form.amount,
        currency: form.currency,
        billingCycle: form.billingCycle,
        billingDay: form.billingDay,
        startDate: form.startToSave,
        billingStartDay: form.billingPin,
        endDate: form.billingCycle === 'One-Time' ? undefined : form.endToSave,
        trialStartedAt: form.trialStartToSave,
        trialEndsAt: form.isTrial ? form.startToSave : null,
        split: form.split,
        status,
      };
    },
    [form]
  );

  /**
   * Warn before a save pushes a monthly budget over (or further over).
   * Resolves true to go ahead.
   */
  const confirmWithinBudget = useCallback(
    async (edited: Subscription): Promise<boolean> => {
      // Custom-category budgets are keyed by category id, which needs the
      // category list: until it has loaded, only the overall budget is checked.
      const categoriesKnown = !isLoadingCategories && !isCategoriesError;
      const allBudgets = settings.budgets ?? NO_BUDGETS;
      const budgets = categoriesKnown ? allBudgets : { ...allBudgets, categories: {} };
      if (budgets.overall === null && !(isPremium && Object.keys(budgets.categories).length)) {
        return true; // no budgets that apply: nothing to check
      }
      // Not loaded yet is not the same as "no subscriptions": load the list.
      const subscriptions = await loadSubscriptionsForBudgetCheck(allSubscriptions, () =>
        listSubscriptions(form.userId)
      );
      if (!subscriptions) return true; // couldn't load: never block the save
      const warnings = projectBudgetWarnings({
        subscriptions,
        edited,
        budgets,
        currency: settings.currency,
        isPremium,
        keyOf: categoryKeyResolver(customCategories),
      });
      if (!warnings.length) return true;
      return confirmAsync(
        t('editor.overBudget'),
        budgetWarningMessage(warnings, settings.currency),
        t('editor.saveAnyway')
      );
    },
    [
      allSubscriptions,
      customCategories,
      form.userId,
      isCategoriesError,
      isLoadingCategories,
      isPremium,
      settings.budgets,
      settings.currency,
    ]
  );

  const saveSubscription = useCallback(async () => {
    const error = form.validate();
    if (error) {
      Alert.alert(t('editor.checkDetails'), error);
      return;
    }

    const priceHistory = await resolvePriceHistory();
    if (priceHistory === false) return;

    const status = form.existing?.status ?? 'Active';
    if (!(await confirmWithinBudget(projectFormSubscription(status)))) return;

    setProcessingAction('save');
    let saved = false;
    try {
      const trialFields = {
        trialStartedAt: form.trialStartToSave,
        trialEndsAt: form.isTrial ? form.startToSave : null,
      };
      const effectiveBillingDay = getEffectiveBillingDay(
        form.billingCycle,
        form.startDate,
        form.billingDay
      );
      const effectiveEndDate = form.billingCycle === 'One-Time' ? undefined : form.endToSave;

      let notificationIdToSave: string | null = null;
      let preservedSnooze: PreservedSnooze = null;

      // For existing subscriptions, update notification
      if (form.existing) {
        // A tray snooze may have landed while the editor was open (stale
        // snapshot). Re-read so we don't clobber it — and so cancellation
        // targets the currently-live notification, not a stale id.
        let freshSub: typeof form.existing | null = null;
        try {
          freshSub = await getSubscription(form.userId, form.existing.id);
        } catch (freshError) {
          console.log('[subscription-editor] fresh re-read failed, using snapshot', freshError);
        }
        if (!freshSub) {
          // Deleted elsewhere while editing — saving would recreate it
          // from stale state. (finally below resets the processing state.)
          Alert.alert(t('editor.noLongerAvailable'), t('editor.deletedCantSave'));
          return;
        }
        preservedSnooze = resolvePreservedSnooze({
          snapshot: form.existing,
          fresh: freshSub,
          keepsReminder: form.reminderDays !== null && form.reminderDays > 0,
        });
        if (
          preservedSnooze &&
          !snoozeFitsTrial(
            { ...trialFields, billingCycle: form.billingCycle },
            preservedSnooze.snoozedUntil
          )
        ) {
          // The edit moved the trial end before that snooze: drop it and
          // recompute the reminder for the new trial below.
          preservedSnooze = null;
        }
        notificationIdToSave = freshSub.notificationId ?? null;
      }

      const payload = buildSubscriptionPayload(form.existing, form.userId, {
        serviceName: form.serviceName.trim(),
        category: form.category,
        amount: form.amount,
        currency: form.currency,
        billingCycle: form.billingCycle,
        billingDay: effectiveBillingDay,
        notes: form.notes.trim() ? form.notes.trim() : undefined,
        startDate: form.startToSave,
        endDate: effectiveEndDate,
        ...trialFields,
        paymentMethod: form.paymentMethod,
        reminderDays: form.reminderDays,
        reminderHour: form.reminderHour,
        split: form.split,
        status: form.existing?.status ?? (form.existing?.isArchived ? 'Archived' : 'Active'),
        priceHistory,
        // Editing normally re-computes the reminder from scratch (snooze
        // cleared) — unless a newer snooze landed mid-edit (see above).
        snoozedUntil: preservedSnooze ? preservedSnooze.snoozedUntil : null,
      });

      const payloadWithNotification = {
        ...payload,
        notificationId: preservedSnooze ? preservedSnooze.notificationId : notificationIdToSave,
      };

      await persistEdit(
        () => form.upsertMutation.mutateAsync(payloadWithNotification),
        !preservedSnooze
      );

      // Small delay to prevent Android crash from race condition during navigation
      setTimeout(() => {
        try {
          router.back();
        } catch {
          // Ignore navigation errors
        }
      }, 100);
      // Saved: keep Save disabled until the screen closes, so a quick second
      // tap can't save again (for a new subscription, a duplicate).
      saved = true;
    } catch (e) {
      console.log('[subscription-editor] save failed', e);
      const msg = e instanceof Error ? e.message : t('common.unknownError');
      Alert.alert(t('editor.couldntSave'), msg);
    } finally {
      if (!saved) setProcessingAction(null);
    }
  }, [
    confirmWithinBudget,
    form,
    projectFormSubscription,
    resolvePriceHistory,
    persistEdit,
    getEffectiveBillingDay,
  ]);

  const handleSave = useCallback(
    () => void runExclusive(saveSubscription),
    [runExclusive, saveSubscription]
  );

  const handleDelete = useCallback(() => {
    if (!form.existing) return;

    Alert.alert(
      t('details.deleteTitle'),
      t('editor.deleteBody', { name: form.existing.serviceName }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
          style: 'destructive',
          onPress: async () => {
            setProcessingAction('delete');
            try {
              // Cancel any scheduled notification first
              if (form.existing!.notificationId) {
                try {
                  await cancelNotification(form.existing!.notificationId);
                } catch (cancelError) {
                  console.log(
                    '[subscription-editor] failed to cancel notification on delete',
                    cancelError
                  );
                  // Continue with deletion anyway
                }
              }
              await form.deleteMutation.mutateAsync(form.existing!.id);
              router.back();
            } catch (e) {
              console.log('[subscription-editor] delete failed', e);
              const msg = e instanceof Error ? e.message : t('common.unknownError');
              Alert.alert(t('details.couldntDelete'), msg);
              setProcessingAction(null);
            }
          },
        },
      ]
    );
  }, [form.deleteMutation, form.existing]);

  const handlePauseResume = useCallback(() => {
    if (!form.existing) return;

    const performPauseResume = async (shouldMerge: boolean) => {
      // Merging form changes saves them too, so a new price is asked about here as well.
      const priceHistory = shouldMerge ? await resolvePriceHistory() : undefined;
      if (priceHistory === false) return;
      // Resuming adds the subscription's cost back: check budgets first.
      if (form.existing!.status === 'Paused') {
        const resumed = shouldMerge
          ? projectFormSubscription('Active')
          : { ...form.existing!, status: 'Active' as const };
        if (!(await confirmWithinBudget(resumed))) return;
      }
      setProcessingAction('pause');
      try {
        const newStatus = (form.existing!.status === 'Paused' ? 'Active' : 'Paused') as
          | 'Active'
          | 'Paused';
        const effectiveBillingDay = shouldMerge
          ? getEffectiveBillingDay(form.billingCycle, form.startDate, form.billingDay)
          : form.existing!.billingDay;
        const existing = form.existing!;
        const endDate = shouldMerge
          ? form.billingCycle === 'One-Time'
            ? undefined
            : form.endToSave
          : existing.endDate;
        const trimmedName = form.serviceName.trim();
        const trimmedNotes = form.notes.trim();

        // Same stale-snapshot hazard as the save path (see handleSave):
        // re-read so a mid-edit tray snooze isn't clobbered.
        let freshSub: typeof existing | null = null;
        try {
          freshSub = await getSubscription(form.userId, existing.id);
        } catch (freshError) {
          console.log('[subscription-editor] fresh re-read failed, using snapshot', freshError);
        }
        if (!freshSub) {
          // Deleted elsewhere — persisting would recreate it from stale state.
          Alert.alert(t('editor.noLongerAvailable'), t('editor.deletedCantUpdate'));
          setProcessingAction(null);
          return;
        }
        let preservedSnooze = resolvePreservedSnooze({
          snapshot: existing,
          fresh: freshSub,
          keepsReminder: shouldMerge
            ? form.reminderDays !== null && form.reminderDays > 0
            : (existing.reminderDays ?? 0) > 0,
        });
        if (
          shouldMerge &&
          preservedSnooze &&
          !snoozeFitsTrial(
            {
              trialStartedAt: form.trialStartToSave,
              trialEndsAt: form.isTrial ? form.startToSave : null,
              billingCycle: form.billingCycle,
            },
            preservedSnooze.snoozedUntil
          )
        ) {
          // Same as the save path: never keep a snooze past the edited trial end.
          preservedSnooze = null;
        }

        const notificationIdToSave = freshSub.notificationId;

        const payloadBase = {
          serviceName: shouldMerge ? trimmedName || existing.serviceName : existing.serviceName,
          category: shouldMerge ? form.category : existing.category,
          amount: shouldMerge ? (form.amount ?? existing.amount) : existing.amount,
          currency: shouldMerge ? form.currency : existing.currency,
          billingCycle: shouldMerge ? form.billingCycle : existing.billingCycle,
          billingDay: shouldMerge ? effectiveBillingDay : existing.billingDay,
          notes: shouldMerge ? trimmedNotes || undefined : existing.notes,
          startDate: shouldMerge ? form.startToSave : existing.startDate,
          // undefined = keep the existing trial (status-only change).
          trialStartedAt: shouldMerge ? form.trialStartToSave : undefined,
          trialEndsAt: shouldMerge ? (form.isTrial ? form.startToSave : null) : undefined,
          endDate,
          paymentMethod: shouldMerge ? form.paymentMethod : existing.paymentMethod,
          reminderDays: shouldMerge ? form.reminderDays : existing.reminderDays,
          reminderHour: shouldMerge ? form.reminderHour : existing.reminderHour,
          notificationId: notificationIdToSave,
          // Merging normally re-computes the reminder (snooze cleared) — unless
          // a newer snooze landed mid-edit (see above); otherwise use the
          // freshly re-read value, never the stale snapshot (a mid-edit
          // un-snooze must stay cleared, not resurrect).
          snoozedUntil: preservedSnooze
            ? preservedSnooze.snoozedUntil
            : shouldMerge
              ? null
              : (freshSub?.snoozedUntil ?? null),
          status: newStatus,
          priceHistory,
          // A status-only change keeps the stored split (fresh read, not the snapshot).
          split: shouldMerge ? form.split : (freshSub.split ?? null),
        };

        await persistEdit(
          () =>
            form.upsertMutation.mutateAsync(
              buildSubscriptionPayload(form.existing, form.userId, payloadBase)
            ),
          shouldMerge && !preservedSnooze
        );
        router.back();
      } catch (e) {
        console.log('[subscription-editor] pause/resume failed', e);
        Alert.alert(t('common.error'), t('editor.statusFailed'));
        setProcessingAction(null);
      }
    };

    if (form.hasChanges) {
      Alert.alert(t('editor.unsavedTitle'), t('editor.unsavedBody'), [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text:
            form.existing.status === 'Paused'
              ? t('editor.saveAndResume')
              : t('editor.saveAndPause'),
          onPress: () => {
            const error = form.validate();
            if (error) {
              Alert.alert(t('editor.checkDetails'), error);
              return;
            }
            void runExclusive(() => performPauseResume(true));
          },
        },
      ]);
    } else {
      void runExclusive(() => performPauseResume(false));
    }
  }, [
    confirmWithinBudget,
    form,
    projectFormSubscription,
    resolvePriceHistory,
    runExclusive,
    persistEdit,
    getEffectiveBillingDay,
  ]);

  const headerLeft = useCallback(
    () => (
      <Pressable
        onPress={() => router.back()}
        style={[styles.headerLeft, { backgroundColor: colors.tertiaryBackground }]}
        testID="subscriptionEditorBack"
      >
        <AppIcon icon={ArrowLeft01Icon} color={colors.text} size={22} />
      </Pressable>
    ),
    [colors]
  );

  const isProcessing = processingAction !== null;

  // Pausing in Recurr doesn't stop the provider converting the trial, and
  // paused subscriptions get no reminders — so block Pause (and "Save &
  // Pause") whenever the resulting subscription would be a running trial.
  // Resuming is always allowed.
  const pauseDisabledReason =
    form.trialBlocksPause && form.existing?.status !== 'Paused'
      ? form.existing?.serviceName
        ? t('editor.trialBlocksPause', { name: form.existing.serviceName })
        : t('editor.trialBlocksPauseNoName')
      : null;

  return (
    <>
      <Stack.Screen
        options={{
          headerTitle: form.title,
          title: form.title,
          headerBackVisible: false,
          headerLeft,
        }}
      />

      <KeyboardAvoidingView
        style={[styles.container, { backgroundColor: colors.background }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        testID="subscriptionEditorScreen"
        onLayout={
          __DEV__
            ? () => {
                if (loggedLayout.current) return;
                loggedLayout.current = true;
                console.log('[editor timing] editor layout', Math.round(performance.now()));
              }
            : undefined
        }
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          onLayout={lowerFields.onViewportLayout}
          onScroll={lowerFields.onScroll}
          scrollEventThrottle={32}
        >
          {form.showLoading && <EditorLoadingState />}

          {form.showNotFound && <EditorNotFoundState />}

          {!form.showLoading && !form.showNotFound && (
            <>
              {/* Service */}
              <FormSection label={t('editor.service')}>
                <Pressable
                  onPress={() => setShowServiceModal(true)}
                  style={[
                    styles.input,
                    {
                      backgroundColor: colors.card,
                      borderColor: colors.border,
                    },
                    isProcessing && styles.disabledInput,
                  ]}
                  disabled={isProcessing}
                  testID="subscriptionEditorServiceName"
                >
                  <View style={styles.serviceRow}>
                    {form.serviceName ? (
                      <ServiceLogo
                        serviceName={form.serviceName}
                        domain={form.serviceDomain}
                        size={32}
                      />
                    ) : null}
                    <Text
                      style={[
                        styles.inputText,
                        !form.serviceName
                          ? { color: colors.secondaryText }
                          : { color: colors.text },
                      ]}
                    >
                      {form.serviceName || t('editor.servicePlaceholder')}
                    </Text>
                  </View>
                </Pressable>
                <DuplicateNotice
                  subscriptions={allSubscriptions}
                  name={form.serviceName}
                  self={form.existing ?? undefined}
                  draft={{
                    amount: form.amount,
                    currency: form.currency,
                    billingCycle: form.billingCycle,
                  }}
                  formatDate={formatDate}
                  disabled={isProcessing}
                />
              </FormSection>

              {/* Category */}
              <FormSection label={t('editor.category')}>
                <CategoryField
                  value={form.category}
                  onSelect={form.setCategory}
                  categories={allCategories}
                  customCategories={customCategories}
                  onCreate={addCategory}
                  disabled={isProcessing}
                  isLoading={isLoadingCategories}
                />
              </FormSection>

              {/* Cost, Currency, Frequency Grid */}
              <View style={styles.grid}>
                <View style={[styles.section, styles.gridItem]}>
                  <Text style={[styles.label, { color: colors.secondaryText }]}>
                    {t('editor.cost')}
                  </Text>
                  <TextInput
                    value={form.amountText}
                    onChangeText={form.handleAmountChange}
                    keyboardType={Platform.OS === 'web' ? 'default' : 'decimal-pad'}
                    placeholder="9.99"
                    placeholderTextColor={colors.secondaryText}
                    style={[
                      styles.input,
                      {
                        backgroundColor: colors.card,
                        borderColor: colors.border,
                        color: colors.text,
                      },
                      isProcessing && styles.disabledInput,
                    ]}
                    editable={!isProcessing}
                    testID="subscriptionEditorAmount"
                  />
                </View>

                <View style={[styles.section, styles.gridItem]}>
                  <Text style={[styles.label, { color: colors.secondaryText }]}>
                    {t('editor.currency')}
                  </Text>
                  <Pressable
                    style={[
                      styles.dropdownButton,
                      { backgroundColor: colors.card, borderColor: colors.border },
                      isProcessing && styles.disabledInput,
                    ]}
                    onPress={() => setShowCurrencyModal(true)}
                    disabled={isProcessing}
                    testID="subscriptionEditorCurrency"
                  >
                    <Text style={[styles.dropdownText, { color: colors.text }]}>
                      {form.currency} ({form.currencySymbol})
                    </Text>
                    <AppIcon icon={ArrowDown01Icon} color={colors.secondaryText} size={16} />
                  </Pressable>
                </View>

                <View style={[styles.section, styles.gridItem]}>
                  <Text style={[styles.label, { color: colors.secondaryText }]}>
                    {t('editor.frequency')}
                  </Text>
                  <Pressable
                    style={[
                      styles.dropdownButton,
                      { backgroundColor: colors.card, borderColor: colors.border },
                      isProcessing && styles.disabledInput,
                    ]}
                    onPress={() => setShowFrequencyModal(true)}
                    disabled={isProcessing}
                    testID="subscriptionEditorFrequency"
                  >
                    <Text style={[styles.dropdownText, { color: colors.text }]}>
                      {cycleLabel(form.billingCycle)}
                    </Text>
                    <AppIcon icon={ArrowDown01Icon} color={colors.secondaryText} size={16} />
                  </Pressable>
                </View>
              </View>

              {sectionsReady ? (
                <>
                  {/* Shared cost */}
                  <SplitSection
                    isSplit={form.isSplit}
                    onToggle={form.setIsSplit}
                    people={form.splitPeople}
                    onPeopleChange={form.setSplitPeople}
                    custom={form.splitCustom}
                    onCustomChange={form.setSplitCustom}
                    percentText={form.splitPercentText}
                    onPercentChange={form.setSplitPercentText}
                    preview={
                      form.split && form.amount > 0
                        ? t('split.preview', {
                            share: formatMoney(
                              form.amount * shareOf({ split: form.split }),
                              form.currency
                            ),
                            total: formatMoney(form.amount, form.currency),
                          })
                        : null
                    }
                    error={form.splitError}
                    disabled={isProcessing}
                  />

                  {/* Free trial (recurring only) */}
                  {form.billingCycle !== 'One-Time' && (
                    <TrialSection
                      isTrial={form.isTrial}
                      onToggle={form.setIsTrial}
                      trialStartDate={form.trialStartDate}
                      onTrialStartChange={form.setTrialStartDate}
                      trialEndDate={form.trialEndDate}
                      onTrialEndChange={form.setTrialEndDate}
                      onSelectPreset={form.selectTrialPreset}
                      isPresetSelected={form.isTrialPresetSelected}
                      formatDate={formatDate}
                      amountLabel={
                        form.amount > 0
                          ? priceWithShare(
                              form.amount,
                              form.amount * shareOf({ split: form.split }),
                              form.currency
                            )
                          : null
                      }
                      trialHasEnded={form.trialHasEnded}
                      reminderDefaulted={form.trialReminderDefaulted}
                      trialError={form.trialError}
                      disabled={isProcessing}
                    />
                  )}

                  {/* Billing Dates */}
                  <BillingDatesSection
                    billingCycle={form.billingCycle}
                    billingDayText={form.billingDayText}
                    onBillingDayChange={form.setBillingDayText}
                    startDate={form.startDate}
                    onStartDateChange={form.setStartDate}
                    endDate={form.endDate}
                    onEndDateChange={form.setEndDate}
                    formatDate={formatDate}
                    normalizeToMidnight={form.normalizeToMidnight}
                    disabled={isProcessing}
                    dateError={form.dateError}
                    isTrial={form.isTrial}
                  />

                  {lowerFields.ready ? (
                    <>
                      {/* Reminders */}
                      <FormSection label={t('editor.reminders')}>
                        <ReminderSection
                          reminderDays={form.reminderDays}
                          reminderHour={form.reminderHour}
                          onReminderDaysChange={handleReminderDaysChange}
                          onReminderHourChange={handleReminderHourChange}
                          showDaysModal={showReminderModal}
                          setShowDaysModal={setShowReminderModal}
                          showTimeModal={showReminderTimeModal}
                          setShowTimeModal={setShowReminderTimeModal}
                          disabled={isProcessing}
                        />
                      </FormSection>

                      {/* Payment Method */}
                      <View style={styles.section}>
                        <PaymentMethodField
                          value={form.paymentMethod}
                          onChange={handlePaymentMethodChange}
                          onClear={() => form.setPaymentMethod(undefined)}
                          showModal={showPaymentMethodModal}
                          setShowModal={setShowPaymentMethodModal}
                          disabled={isProcessing}
                        />
                      </View>

                      {/* Notes */}
                      <FormSection label={t('editor.notes')}>
                        <TextInput
                          value={form.notes}
                          onChangeText={form.setNotes}
                          multiline
                          placeholder={t('editor.notesPlaceholder')}
                          placeholderTextColor={colors.secondaryText}
                          style={[
                            styles.input,
                            styles.textArea,
                            {
                              backgroundColor: colors.card,
                              borderColor: colors.border,
                              color: colors.text,
                            },
                            isProcessing && styles.disabledInput,
                          ]}
                          editable={!isProcessing}
                          testID="subscriptionEditorNotes"
                        />
                      </FormSection>

                      {/* Action Buttons */}
                      <EditorActionButtons
                        isEditing={Boolean(form.existing)}
                        isPaused={form.existing?.status === 'Paused'}
                        processingAction={processingAction}
                        isSaveDisabled={Boolean(form.existing) && !form.hasChanges}
                        pauseDisabledReason={pauseDisabledReason}
                        onSave={handleSave}
                        onPauseResume={handlePauseResume}
                        onDelete={handleDelete}
                      />
                    </>
                  ) : (
                    <View
                      style={styles.lowerFieldsPlaceholder}
                      onLayout={lowerFields.onPlaceholderLayout}
                    />
                  )}
                </>
              ) : (
                <View accessible={false} pointerEvents="none" style={styles.section}>
                  <View style={[styles.sectionPlaceholder, { backgroundColor: colors.cardAlt }]} />
                  <View style={[styles.sectionPlaceholder, { backgroundColor: colors.cardAlt }]} />
                </View>
              )}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Modals */}
      <ServiceSelectorModal
        visible={showServiceModal}
        selectedService={form.serviceName}
        onSelect={handleServiceSelect}
        onClose={() => setShowServiceModal(false)}
      />
      <CurrencySelectorModal
        visible={showCurrencyModal}
        selectedCurrency={form.currency}
        onSelect={handleCurrencySelect}
        onClose={() => setShowCurrencyModal(false)}
      />
      <FrequencySelectorModal
        visible={showFrequencyModal}
        selectedFrequency={form.billingCycle}
        onSelect={handleFrequencySelect}
        onClose={() => setShowFrequencyModal(false)}
      />
      {form.existing && form.priceChangeOptions && (
        <PriceChangeModal
          visible={priceQuestion !== null}
          oldPriceLabel={formatMoney(form.existing.amount, form.existing.currency)}
          newPriceLabel={formatMoney(form.amount, form.currency)}
          options={form.priceChangeOptions}
          correctionSince={correctionStartDate(form.existing)}
          formatDate={formatDate}
          onConfirm={answerPriceQuestion}
          onCancel={() => answerPriceQuestion(null)}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  lowerFieldsPlaceholder: {
    // Keep enough scroll range to approach the fields before mounting them.
    height: 360,
  },
  sectionPlaceholder: {
    height: 48,
    borderRadius: BORDER_RADIUS.control,
  },
  container: {
    flex: 1,
  },
  content: {
    padding: SPACING.xl,
    paddingBottom: 40,
    gap: SPACING.xl,
  },
  headerLeft: {
    width: 40,
    height: 40,
    borderRadius: BORDER_RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: {
    gap: SPACING.md,
  },
  label: {
    textTransform: 'uppercase',
    fontSize: FONT_SIZE.sm - 1,
    fontFamily: FONT_FAMILY.bold,
    letterSpacing: 0.4,
    marginLeft: SPACING.xs,
  },
  input: {
    minHeight: 56,
    borderRadius: BORDER_RADIUS.control,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.lg,
    fontSize: FONT_SIZE.lg - 1,
    fontFamily: FONT_FAMILY.semiBold,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    justifyContent: 'center',
  },
  inputText: {
    fontSize: FONT_SIZE.lg - 1,
    fontFamily: FONT_FAMILY.semiBold,
  },
  serviceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  textArea: {
    minHeight: 100,
    textAlignVertical: 'top',
    paddingTop: SPACING.lg,
  },
  grid: {
    flexDirection: 'row',
    gap: 5,
  },
  gridItem: {
    flex: 1,
  },
  dropdownButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    minHeight: 56,
    borderRadius: BORDER_RADIUS.control,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.lg,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  dropdownText: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: FONT_SIZE.md - 1,
  },
  disabledInput: {
    opacity: 0.5,
  },
});
