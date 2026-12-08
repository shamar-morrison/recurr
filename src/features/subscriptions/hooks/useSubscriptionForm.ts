import { useCallback, useEffect, useMemo, useState } from 'react';

import { ServiceSelection } from '@/src/components/ServiceSelectorModal';
import { CURRENCIES } from '@/src/constants/currencies';
import { getServiceByName, getServiceDomain } from '@/src/constants/services';
import { useAuth } from '@/src/features/auth/AuthProvider';
import {
  useDeleteSubscriptionMutation,
  useSubscriptionQuery,
  useUpsertSubscriptionMutation,
} from '@/src/features/subscriptions/subscriptionsHooks';
import {
  clampBillingDay,
  computeTrialEnd,
  nthBillingDate,
} from '@/src/features/subscriptions/subscriptionsUtils';
import {
  BillingCycle,
  DEFAULT_TRIAL_REMINDER_DAYS,
  PaymentMethod,
  REMINDER_OPTIONS,
  ReminderDays,
  ReminderHour,
  SubscriptionCategory,
  TRIAL_LENGTH_OPTIONS,
  TrialLength,
} from '@/src/features/subscriptions/types';
import { priceChangeOptions as getPriceChangeOptions } from '@/src/features/subscriptions/priceHistory';
import { useDayKey } from '@/src/hooks/useDayKey';
import { getDefaultPriceInCurrency } from '@/src/lib/currencyConversion';
import { calendarDay, paymentDay } from '../paymentDecisions';
import {
  displayEndDay,
  displayStartDay,
  displayTrialStart,
  editedInstant,
} from '../billingCalendar';
import { appLocale, t } from '@/src/i18n';
import { useSplitField } from './useSplitField';
import { parseAmount } from '@/src/utils/parseAmount';

const DEFAULT_TRIAL_LENGTH: TrialLength = TRIAL_LENGTH_OPTIONS[0].value;

function sameTrialLength(a: TrialLength | null, b: TrialLength | null): boolean {
  if (!a || !b) return a === b;
  return 'days' in a ? 'days' in b && a.days === b.days : 'months' in b && a.months === b.months;
}

/** The preset that produces `end` from `start`, or null for a custom end date. */
function matchTrialPreset(start: Date, end: Date): TrialLength | null {
  const match = TRIAL_LENGTH_OPTIONS.find(
    (o) => computeTrialEnd(start, o.value).getTime() === end.getTime()
  );
  return match?.value ?? null;
}

interface UseSubscriptionFormOptions {
  editingId?: string;
}

/**
 * Custom hook for managing subscription form state.
 * Handles form fields, validation, and data loading.
 */
export function useSubscriptionForm({ editingId }: UseSubscriptionFormOptions = {}) {
  const { settings, user } = useAuth();
  const userId = user?.uid ?? '';
  const upsertMutation = useUpsertSubscriptionMutation();
  const deleteMutation = useDeleteSubscriptionMutation();

  // Load specific subscription (decoupled from list)
  const subscriptionQuery = useSubscriptionQuery(editingId);
  const existing = subscriptionQuery.data ?? null;

  // Default currency
  const defaultCurrency = useMemo(() => {
    try {
      const resolved = new Intl.NumberFormat(appLocale(), {
        style: 'currency',
        currency: 'USD',
      }).resolvedOptions().currency;
      return settings.currency || resolved || 'USD';
    } catch (e) {
      console.log('[useSubscriptionForm] defaultCurrency failed', e);
      return settings.currency || 'USD';
    }
  }, [settings.currency]);

  // Normalize date to midnight
  const normalizeToMidnight = useCallback((date: Date): Date => {
    const normalized = new Date(date);
    normalized.setHours(0, 0, 0, 0);
    return normalized;
  }, []);

  // Form state
  const [serviceName, setServiceName] = useState<string>('');
  const [category, setCategory] = useState<SubscriptionCategory>('Streaming');
  const [amountText, setAmountText] = useState<string>('');
  const [hasManuallyEditedAmount, setHasManuallyEditedAmount] = useState(false);
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('Monthly');
  const [billingDayText, setBillingDayText] = useState<string>('1');
  const [notes, setNotes] = useState<string>('');
  const [currency, setCurrency] = useState<string>(defaultCurrency);
  const [startDate, setStartDate] = useState<Date>(() => normalizeToMidnight(new Date()));
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | undefined>(undefined);
  const [reminderDays, setReminderDaysState] = useState<ReminderDays>(null);
  const [reminderHour, setReminderHour] = useState<ReminderHour>(12);

  // Free trial state. The trial end is the first paid charge; while a trial
  // is on, it replaces startDate as the billing anchor (startDate itself is
  // left untouched so switching the trial off restores it).
  const [isTrial, setIsTrialState] = useState(false);
  const [trialStartDate, setTrialStartDateState] = useState<Date>(() =>
    normalizeToMidnight(new Date())
  );
  const [trialEndDate, setTrialEndDateState] = useState<Date>(() =>
    computeTrialEnd(new Date(), DEFAULT_TRIAL_LENGTH)
  );
  const [trialPreset, setTrialPreset] = useState<TrialLength | null>(DEFAULT_TRIAL_LENGTH);
  /** True when turning the trial on switched reminders from None to the default. */
  const [trialReminderDefaulted, setTrialReminderDefaulted] = useState(false);

  // Currency symbol
  const currencySymbol = useMemo(() => {
    return CURRENCIES.find((c) => c.code === currency)?.symbol ?? '$';
  }, [currency]);

  // Service domain for logo
  const serviceDomain = useMemo(() => {
    return serviceName ? getServiceDomain(serviceName) : undefined;
  }, [serviceName]);

  // Load existing subscription data
  useEffect(() => {
    if (!editingId) return;
    if (!existing) return;

    setServiceName(existing.serviceName ?? '');
    setCategory(existing.category ?? 'Other');
    setAmountText(existing.amount != null ? String(existing.amount) : '');
    setBillingCycle(existing.billingCycle ?? 'Monthly');
    setBillingDayText(existing.billingDay != null ? String(existing.billingDay) : '1');
    setNotes(existing.notes ?? '');
    setCurrency(existing.currency ?? defaultCurrency);
    setStartDate(existing.startDate ? displayStartDay(existing)! : normalizeToMidnight(new Date()));
    setEndDate(displayEndDay(existing) ?? null);
    setPaymentMethod(existing.paymentMethod);

    // Validate reminderDays against allowed options
    const validReminderDays = REMINDER_OPTIONS.find((o) => o.value === existing.reminderDays);
    setReminderDaysState(validReminderDays ? validReminderDays.value : null);
    setReminderHour(existing.reminderHour ?? 12);
    setHasManuallyEditedAmount(false);

    if (typeof existing.trialEndsAt === 'number') {
      const end =
        existing.billingStartDay && existing.trialEndsAt === existing.startDate
          ? calendarDay(existing.billingStartDay)
          : normalizeToMidnight(new Date(existing.trialEndsAt));
      const start =
        displayTrialStart(existing) ??
        normalizeToMidnight(
          new Date(existing.trialStartedAt ?? existing.createdAt ?? existing.trialEndsAt)
        );
      setIsTrialState(true);
      setTrialStartDateState(start);
      setTrialEndDateState(end);
      setTrialPreset(matchTrialPreset(start, end));
    } else {
      setIsTrialState(false);
    }
    setTrialReminderDefaulted(false);
  }, [defaultCurrency, editingId, existing, normalizeToMidnight]);

  // Trials never apply to one-time payments.
  const trialActive = isTrial && billingCycle !== 'One-Time';
  /** The billing anchor actually saved: the first charge for trials. */
  const effectiveStartDate = trialActive ? trialEndDate : startDate;
  const startToSave = editedInstant(
    effectiveStartDate,
    existing?.startDate,
    existing?.billingStartDay
  );
  const billingPin = existing?.startDate === startToSave ? existing.billingStartDay : undefined;
  const originalTrialStart = existing && displayTrialStart(existing);
  const trialStartToSave = trialActive
    ? editedInstant(
        trialStartDate,
        existing?.trialStartedAt,
        originalTrialStart ? paymentDay(originalTrialStart) : undefined
      )
    : null;
  const originalEnd = existing && displayEndDay(existing);
  const endToSave = endDate
    ? editedInstant(endDate, existing?.endDate, originalEnd ? paymentDay(originalEnd) : undefined)
    : undefined;

  const setReminderDays = useCallback((days: ReminderDays) => {
    setReminderDaysState(days);
    setTrialReminderDefaulted(false);
  }, []);

  const setIsTrial = useCallback(
    (on: boolean) => {
      setIsTrialState(on);
      if (on && reminderDays === null) {
        // Missing the conversion is the whole point — default a reminder on.
        setReminderDaysState(DEFAULT_TRIAL_REMINDER_DAYS);
        setTrialReminderDefaulted(true);
      } else if (!on && trialReminderDefaulted) {
        // Undo our own default, but never a reminder the user picked.
        setReminderDaysState(null);
        setTrialReminderDefaulted(false);
      }
    },
    [reminderDays, trialReminderDefaulted]
  );

  const setTrialStartDate = useCallback(
    (date: Date) => {
      const start = normalizeToMidnight(date);
      setTrialStartDateState(start);
      if (trialPreset) setTrialEndDateState(computeTrialEnd(start, trialPreset));
    },
    [normalizeToMidnight, trialPreset]
  );

  const selectTrialPreset = useCallback(
    (preset: TrialLength) => {
      setTrialPreset(preset);
      setTrialEndDateState(computeTrialEnd(trialStartDate, preset));
    },
    [trialStartDate]
  );

  const setTrialEndDate = useCallback(
    (date: Date) => {
      setTrialPreset(null);
      setTrialEndDateState(normalizeToMidnight(date));
    },
    [normalizeToMidnight]
  );

  const isTrialPresetSelected = useCallback(
    (preset: TrialLength) => sameTrialLength(trialPreset, preset),
    [trialPreset]
  );

  const trialError = useMemo(() => {
    if (!trialActive) return null;
    if (trialEndDate.getTime() <= trialStartDate.getTime()) {
      return t('editor.trialEndAfterStart');
    }
    return null;
  }, [trialActive, trialEndDate, trialStartDate]);

  /** The trial end has already passed: it's billed as a normal subscription now. */
  // Today's date as a key, so this re-evaluates if the editor stays open
  // across midnight (or returns from the background on a later day).
  const dayKey = useDayKey();
  const trialHasEnded = useMemo(() => {
    if (!trialActive) return false;
    return trialEndDate.getTime() < dayKey;
  }, [dayKey, trialActive, trialEndDate]);

  /**
   * Pausing doesn't stop the provider converting a running trial, and paused
   * subscriptions get no reminders. Judged on the pending form (which equals
   * the saved state when unchanged) so "Save & Pause" can't save a paused trial.
   */
  const trialBlocksPause = trialActive && !trialHasEnded;

  // Computed values
  const amount = useMemo(() => {
    // Not an amount ("abc", "9,9,9") counts as none, which asks for one.
    const n = parseAmount(amountText);
    return Number.isFinite(n) ? n : 0;
  }, [amountText]);

  // Shared cost (see split.ts).
  const splitField = useSplitField(editingId ? existing : null);
  const splitError = splitField.error;

  const billingDay = useMemo(() => {
    // A trial's first charge fixes the billing day.
    if (trialActive) return trialEndDate.getDate();
    const n = Number(billingDayText.replace(/[^0-9]/g, ''));
    return clampBillingDay(Number.isFinite(n) ? n : 1);
  }, [billingDayText, trialActive, trialEndDate]);

  // Date validation error
  const dateError = useMemo(() => {
    const anchor = effectiveStartDate;
    if (!anchor || !endDate) return null;

    if (endDate < anchor) {
      return trialActive ? t('editor.endBeforeFirstCharge') : t('editor.endBeforeStart');
    }

    // Check that end date is at least one billing cycle after start date
    // ("one cycle" = the second charge on the shared schedule, so month-end
    // starts clamp: Jan 31 + one month = Feb 28, not Mar 3).
    const CYCLE_NAMES = {
      Weekly: 'weekly',
      'Bi-weekly': 'biweekly',
      Monthly: 'monthly',
      Quarterly: 'quarterly',
      Semiannual: 'semiannual',
      Yearly: 'yearly',
    } as const satisfies Record<Exclude<BillingCycle, 'One-Time'>, string>;
    // No minimum duration for one-time payments
    if (billingCycle === 'One-Time') return null;
    const cycleName = t(`editor.oneCycle.${CYCLE_NAMES[billingCycle]}`);
    const minEndDate = nthBillingDate(anchor, billingCycle, 1);

    if (endDate < minEndDate) {
      return trialActive
        ? t('editor.endAtLeastAfterFirstCharge', { cycle: cycleName })
        : t('editor.endAtLeastAfterStart', { cycle: cycleName });
    }

    return null;
  }, [effectiveStartDate, endDate, billingCycle, trialActive]);

  // Form validation
  const validate = useCallback((): string | null => {
    if (!serviceName.trim()) return t('editor.serviceRequired');
    if (!Number.isFinite(amount) || amount <= 0) return t('editor.amountRequired');
    if (splitError) return splitError;
    if (billingCycle !== 'One-Time') {
      if (!Number.isFinite(billingDay) || billingDay < 1 || billingDay > 31)
        return t('editor.billingDayRange');
      if (trialError) return trialError;
      if (dateError) return dateError;
    }
    return null;
  }, [amount, billingCycle, billingDay, dateError, serviceName, splitError, trialError]);

  // Price changes on an existing subscription may need "price changed or
  // fix a mistake?" (see priceHistory.ts). Judged on the EDITED schedule
  // with the OLD price as current, which is what a recorded change applies to.
  const priceChanged =
    Boolean(existing) &&
    (Math.abs(amount - (existing?.amount ?? 0)) > 0.001 || currency !== existing?.currency);

  const priceChangeSchedule = useMemo(() => {
    if (!existing) return null;
    return {
      ...existing,
      billingCycle,
      startDate: startToSave,
      billingStartDay: billingPin,
      endDate: billingCycle === 'One-Time' ? undefined : endToSave,
      amount: existing.amount,
      currency: existing.currency,
    };
  }, [billingCycle, startToSave, billingPin, endToSave, existing]);

  const priceChangeOptions = useMemo(
    () => (priceChangeSchedule ? getPriceChangeOptions(priceChangeSchedule, new Date()) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- dayKey invalidates "now"
    [priceChangeSchedule, dayKey]
  );

  // Check for unsaved changes
  const hasChanges = useMemo(() => {
    if (!existing) return false;
    return (
      serviceName.trim() !== existing.serviceName ||
      category !== existing.category ||
      Math.abs(amount - existing.amount) > 0.001 ||
      currency !== existing.currency ||
      billingCycle !== existing.billingCycle ||
      (billingCycle !== 'One-Time' && billingDay !== existing.billingDay) ||
      (notes || '') !== (existing.notes || '') ||
      startToSave !== (existing.startDate ?? normalizeToMidnight(new Date()).getTime()) ||
      (trialActive ? startToSave : null) !== (existing.trialEndsAt ?? null) ||
      trialStartToSave !== (existing.trialStartedAt ?? null) ||
      endToSave !== existing.endDate ||
      paymentMethod !== existing.paymentMethod ||
      reminderDays !== existing.reminderDays ||
      reminderHour !== existing.reminderHour ||
      splitField.changed
    );
  }, [
    splitField.changed,
    amount,
    billingCycle,
    billingDay,
    category,
    currency,
    startToSave,
    trialStartToSave,
    endToSave,
    existing,
    normalizeToMidnight,
    notes,
    paymentMethod,
    reminderDays,
    reminderHour,
    serviceName,
    trialActive,
  ]);

  // Handlers
  const handleServiceSelect = useCallback(
    (service: ServiceSelection) => {
      setServiceName(service.name);
      setCategory(service.category);

      // Pre-fill cost from default price (only if user hasn't manually edited)
      if (!editingId && !hasManuallyEditedAmount) {
        const serviceData = getServiceByName(service.name);
        if (serviceData?.defaultPriceUSD) {
          const convertedPrice = getDefaultPriceInCurrency(serviceData.defaultPriceUSD, currency);
          if (convertedPrice !== undefined) {
            setAmountText(String(convertedPrice));
          }
        } else {
          setAmountText('');
        }
      }
    },
    [editingId, hasManuallyEditedAmount, currency]
  );

  const handleCurrencySelect = useCallback(
    (currencyCode: string) => {
      setCurrency(currencyCode);

      // Recalculate price for new currency (only if user hasn't manually edited)
      if (!editingId && !hasManuallyEditedAmount && serviceName) {
        const serviceData = getServiceByName(serviceName);
        if (serviceData?.defaultPriceUSD) {
          const convertedPrice = getDefaultPriceInCurrency(
            serviceData.defaultPriceUSD,
            currencyCode
          );
          if (convertedPrice !== undefined) {
            setAmountText(String(convertedPrice));
          }
        }
      }
    },
    [editingId, hasManuallyEditedAmount, serviceName]
  );

  const handleAmountChange = useCallback((text: string) => {
    setAmountText(text);
    setHasManuallyEditedAmount(true);
  }, []);

  // Title based on billing cycle and editing state
  const title = useMemo(() => {
    if (billingCycle === 'One-Time') {
      return existing ? t('editor.editOneTime') : t('editor.newOneTime');
    }
    return existing ? t('editor.editSubscription') : t('editor.newSubscription');
  }, [billingCycle, existing]);

  // Loading/not found states
  const showLoading = Boolean(editingId) && subscriptionQuery.isLoading;
  const showNotFound = Boolean(editingId) && !subscriptionQuery.isLoading && !existing;

  return {
    // Data
    userId,
    existing,
    subscriptionQuery,
    upsertMutation,
    deleteMutation,
    defaultCurrency,
    normalizeToMidnight,

    startToSave,
    trialStartToSave,
    endToSave,
    billingPin,

    // Form fields
    serviceName,
    setServiceName,
    category,
    setCategory,
    amountText,
    handleAmountChange,
    billingCycle,
    setBillingCycle,
    billingDayText,
    setBillingDayText,
    notes,
    setNotes,
    currency,
    setCurrency,
    startDate,
    setStartDate,
    endDate,
    setEndDate,
    paymentMethod,
    setPaymentMethod,
    reminderDays,
    setReminderDays,
    reminderHour,
    setReminderHour,

    // Free trial
    isTrial: trialActive,
    setIsTrial,
    trialStartDate,
    setTrialStartDate,
    trialEndDate,
    setTrialEndDate,
    selectTrialPreset,
    isTrialPresetSelected,
    trialReminderDefaulted,
    trialHasEnded,
    trialBlocksPause,
    trialError,
    effectiveStartDate,

    // Shared cost
    isSplit: splitField.isSplit,
    setIsSplit: splitField.setIsSplit,
    splitPeople: splitField.people,
    setSplitPeople: splitField.setPeople,
    splitCustom: splitField.custom,
    setSplitCustom: splitField.setCustom,
    splitPercentText: splitField.percentText,
    setSplitPercentText: splitField.setPercentText,
    splitError,
    split: splitField.split,

    // Price changes
    priceChanged,
    priceChangeSchedule,
    priceChangeOptions,

    // Computed values
    amount,
    billingDay,
    currencySymbol,
    serviceDomain,
    dateError,
    title,
    hasChanges,

    // Handlers
    handleServiceSelect,
    handleCurrencySelect,
    validate,

    // States
    showLoading,
    showNotFound,
    canDelete: Boolean(existing),
  };
}
