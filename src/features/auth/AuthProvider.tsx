import createContextHook from '@nkzw/create-context-hook';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  PasswordValidationStatus,
  signInWithEmailAndPassword,
  signInWithCredential,
  signOut,
  User,
  validatePassword,
} from 'firebase/auth';
import { doc, getDoc, onSnapshot, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { GoogleAuth } from 'react-native-google-auth';

import { CURRENCIES } from '@/src/constants/currencies';
import {
  DATE_FORMAT_OPTIONS,
  DateFormatId,
  DEFAULT_DATE_FORMAT,
  isValidDateFormatId,
} from '@/src/constants/dateFormats';
import {
  Budgets,
  convertBudgets,
  NO_BUDGETS,
  normalizeBudgets,
  restoreBudgetsAfterFailedSave,
} from '@/src/features/budgets/budgets';
import { firestore, getFirebaseAuth, isFirebaseConfigured } from '@/src/lib/firebase';
import {
  DEFAULT_DIGEST,
  normalizeDigest,
  type DigestSettings,
} from '@/src/features/digest/digestSettings';
import { clearAttachmentCache } from '@/src/features/attachments/openAttachment';
import { cancelAllNotifications } from '@/src/features/notifications/notificationService';
import { blockDigests, cancelDigests } from '@/src/features/digest/digestScheduler';
import { getFirestoreErrorMessage } from '@/src/lib/firestore';

// Web Client ID from google-services.json (client_type: 3)
const WEB_CLIENT_ID = '845079285876-u5aeaifg6nsqa3jkjtit099tfarmdvps.apps.googleusercontent.com';

export type UserSettings = {
  remindDaysBeforeBilling: number;
  currency: string;
  dateFormat: DateFormatId;
  /** Monthly budgets in `currency` (see features/budgets). */
  budgets: Budgets;
  /** The weekly summary notification (see features/digest). */
  weeklyDigest: DigestSettings;
};

export type PlanStatus = {
  isPremium: boolean;
  updatedAt?: number;
};

export type AuthState = {
  user: User | null;
  isReady: boolean;
  isFirebaseReady: boolean;
  isPremium: boolean;
  settings: UserSettings;
  signOutUser: () => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signInWithEmailPassword: (email: string, password: string) => Promise<void>;
  setReminderDays: (days: number) => Promise<void>;
  setCurrency: (currency: string) => Promise<void>;
  setDateFormat: (format: DateFormatId) => Promise<void>;
  setBudgets: (budgets: Budgets) => Promise<void>;
  setWeeklyDigest: (digest: DigestSettings) => Promise<void>;
  /** Development only: turns Premium off so the purchase can be tested again. */
  resetPremiumForTesting: () => Promise<void>;
  markOnboardingComplete: () => Promise<void>;
  hasCompletedOnboarding: boolean;
};

const DEFAULT_SETTINGS: UserSettings = {
  remindDaysBeforeBilling: 3,
  currency: 'USD',
  dateFormat: DEFAULT_DATE_FORMAT,
  budgets: NO_BUDGETS,
  weeklyDigest: DEFAULT_DIGEST,
};

const ONBOARDING_KEY = 'onboardingComplete:v1';
const NETWORK_ERROR_CODES = new Set(['auth/network-request-failed', 'unavailable']);
const GENERIC_AUTH_ERROR_TITLE = 'Sign-in Error';

type SupportedAuthProvider = 'google' | 'email' | 'apple' | 'anonymous' | 'unknown';

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function getAuthErrorCode(error: unknown): string | null {
  const code = (error as { code?: unknown })?.code;
  return typeof code === 'string' ? code : null;
}

function isNetworkError(error: unknown): boolean {
  const code = getAuthErrorCode(error);
  if (code && NETWORK_ERROR_CODES.has(code)) {
    return true;
  }

  const message = (error as { message?: unknown })?.message;
  return typeof message === 'string' && message.toLowerCase().includes('network');
}

function formatPasswordPolicyMessage(status: PasswordValidationStatus): string | null {
  const requirements: string[] = [];
  const strengthOptions = status.passwordPolicy.customStrengthOptions;

  if (status.meetsMinPasswordLength === false && strengthOptions.minPasswordLength) {
    requirements.push(`Be at least ${strengthOptions.minPasswordLength} characters long`);
  }

  if (status.meetsMaxPasswordLength === false && strengthOptions.maxPasswordLength) {
    requirements.push(`Be no more than ${strengthOptions.maxPasswordLength} characters long`);
  }

  if (status.containsLowercaseLetter === false && strengthOptions.containsLowercaseLetter) {
    requirements.push('Include a lowercase letter');
  }

  if (status.containsUppercaseLetter === false && strengthOptions.containsUppercaseLetter) {
    requirements.push('Include an uppercase letter');
  }

  if (status.containsNumericCharacter === false && strengthOptions.containsNumericCharacter) {
    requirements.push('Include a number');
  }

  if (
    status.containsNonAlphanumericCharacter === false &&
    strengthOptions.containsNonAlphanumericCharacter
  ) {
    requirements.push('Include a special character');
  }

  if (requirements.length === 0) {
    return null;
  }

  return `Your password must:\n• ${requirements.join('\n• ')}`;
}

function getAuthProviderFromData(
  providerData: User['providerData'],
  isAnonymous: boolean
): SupportedAuthProvider {
  if (providerData.some((provider) => provider.providerId === 'google.com')) {
    return 'google';
  }
  if (providerData.some((provider) => provider.providerId === 'password')) {
    return 'email';
  }
  if (providerData.some((provider) => provider.providerId === 'apple.com')) {
    return 'apple';
  }
  if (isAnonymous) {
    return 'anonymous';
  }
  return 'unknown';
}

export const [AuthProvider, useAuth] = createContextHook<AuthState>(() => {
  const [user, setUser] = useState<User | null>(null);
  const [isReady, setIsReady] = useState<boolean>(false);
  const [isPremium, setIsPremium] = useState<boolean>(false);
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  // Latest settings for setters that derive one field from another.
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState<boolean>(false);

  const isFirebaseReady = isFirebaseConfigured();

  useEffect(() => {
    let cancelled = false;

    const loadLocal = async () => {
      try {
        const onboarding = await AsyncStorage.getItem(ONBOARDING_KEY);
        if (!cancelled) setHasCompletedOnboarding(onboarding === '1');
      } catch (e) {
        console.log('[auth] loadLocal failed', e);
      }
    };

    loadLocal();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isFirebaseReady) {
      console.log('[auth] Firebase not configured; app will run in limited mode');
      setIsReady(true);
      return;
    }

    const auth = getFirebaseAuth();
    let unsubUserDoc: (() => void) | null = null;

    const unsub = onAuthStateChanged(auth, async (u) => {
      console.log('[auth] onAuthStateChanged', { uid: u?.uid ?? null });
      setUser(u);

      // Clean up previous user doc listener if any
      if (unsubUserDoc) {
        unsubUserDoc();
        unsubUserDoc = null;
      }

      if (!u) {
        setIsPremium(false);
        setSettings(DEFAULT_SETTINGS);
        setIsReady(true);
        return;
      }

      const userRef = doc(firestore, 'users', u.uid);

      // Check if user doc exists, create if not
      try {
        const snap = await getDoc(userRef);
        if (!snap.exists()) {
          const authProvider = getAuthProviderFromData(u.providerData, u.isAnonymous);

          await setDoc(userRef, {
            createdAt: serverTimestamp(),
            email: u.email ?? null,
            displayName: u.displayName ?? null,
            photoURL: u.photoURL ?? null,
            isPremium: false,
            settings: {
              remindDaysBeforeBilling: DEFAULT_SETTINGS.remindDaysBeforeBilling,
              currency: DEFAULT_SETTINGS.currency,
              dateFormat: DEFAULT_SETTINGS.dateFormat,
            },
            authProvider,
          });
        }
      } catch (e) {
        console.log('[auth] failed to check/create user doc', e);
        setIsReady(true);
        return;
      }

      // Set up real-time listener for user document
      // This ensures isPremium and settings update immediately when changed in Firestore
      unsubUserDoc = onSnapshot(
        userRef,
        async (snap) => {
          if (!snap.exists()) {
            setIsPremium(false);
            setSettings(DEFAULT_SETTINGS);
            setIsReady(true);
            return;
          }

          const data = snap.data() as {
            isPremium?: boolean;
            settings?: Partial<UserSettings>;
            displayName?: string;
            photoURL?: string;
            email?: string;
          };

          // Update profile data if it has changed (e.g., user updated their Google profile)
          const updates: Record<string, unknown> = {};
          if (u.displayName && data.displayName !== u.displayName) {
            updates.displayName = u.displayName;
          }
          if (u.photoURL && data.photoURL !== u.photoURL) {
            updates.photoURL = u.photoURL;
          }
          if (u.email && data.email !== u.email) {
            updates.email = u.email;
          }
          if (Object.keys(updates).length > 0) {
            try {
              await updateDoc(userRef, updates);
            } catch (e) {
              console.log('[auth] failed to update profile data', e);
            }
          }

          setIsPremium(Boolean(data.isPremium));

          // Validate dateFormat from Firestore - fall back to default if invalid or missing
          const rawDateFormat = data.settings?.dateFormat;
          const validatedDateFormat = isValidDateFormatId(rawDateFormat)
            ? rawDateFormat
            : DEFAULT_SETTINGS.dateFormat;

          setSettings({
            remindDaysBeforeBilling:
              data.settings?.remindDaysBeforeBilling ?? DEFAULT_SETTINGS.remindDaysBeforeBilling,
            currency: data.settings?.currency ?? DEFAULT_SETTINGS.currency,
            dateFormat: validatedDateFormat,
            budgets: normalizeBudgets(data.settings?.budgets),
            weeklyDigest: normalizeDigest(data.settings?.weeklyDigest),
          });

          setIsReady(true);
        },
        (error) => {
          console.log('[auth] user doc listener error', error);
          setIsReady(true);
        }
      );
    });

    return () => {
      unsub();
      if (unsubUserDoc) {
        unsubUserDoc();
      }
    };
  }, [isFirebaseReady]);

  useEffect(() => {
    GoogleAuth.configure({
      androidClientId: WEB_CLIENT_ID,
      offlineAccess: false,
    });
  }, []);

  const signInWithGoogle = useCallback(async () => {
    console.log('[auth] signInWithGoogle');
    if (!isFirebaseReady) throw new Error('Firebase is not configured');

    try {
      // Sign in with Google - uses response.type pattern per library API
      const response = await GoogleAuth.signIn();

      if (response.type === 'cancelled') {
        // User cancelled the sign-in flow - don't show alert, just return
        console.log('[auth] Google Sign-In cancelled by user');
        return;
      }

      if (response.type === 'noSavedCredentialFound') {
        // No saved credential found - this shouldn't happen with interactive sign-in
        // but handle it gracefully
        console.log('[auth] No saved Google credential found');
        Alert.alert('Sign-in Error', 'No Google account found. Please try again.');
        return;
      }

      const { idToken } = response.data;

      if (!idToken) {
        throw new Error('No ID token received from Google');
      }

      // Create Firebase credential
      const credential = GoogleAuthProvider.credential(idToken);

      // Sign in to Firebase with the credential
      const auth = getFirebaseAuth();
      await signInWithCredential(auth, credential);

      // The onAuthStateChanged listener will handle setting the user state and creating/updating the user document
    } catch (error: unknown) {
      console.error('[auth] Google Sign-In Error:', error);

      // Handle specific error cases
      const errorCode = (error as { code?: string })?.code;
      const errorMessage = (error as { message?: string })?.message || '';

      if (errorCode === 'IN_PROGRESS' || errorMessage.includes('in progress')) {
        Alert.alert('Sign-in in progress', 'Please wait for the current sign-in to complete.');
      } else if (
        errorCode === 'PLAY_SERVICES_NOT_AVAILABLE' ||
        errorMessage.includes('Play Services')
      ) {
        Alert.alert(
          'Google Play Services',
          'Google Play Services is not available on this device.'
        );
      } else {
        Alert.alert('Sign-in Error', 'Failed to sign in with Google. Please try again.');
      }

      throw error;
    }
  }, [isFirebaseReady]);

  const signInWithEmailPassword = useCallback(
    async (email: string, password: string) => {
      if (!isFirebaseReady) throw new Error('Firebase is not configured');

      const normalizedEmail = normalizeEmail(email);
      const auth = getFirebaseAuth();

      const getPasswordPolicyMessage = async () => {
        try {
          const validationStatus = await validatePassword(auth, password);
          if (validationStatus.isValid) {
            return null;
          }

          return formatPasswordPolicyMessage(validationStatus);
        } catch (validationError) {
          console.log('[auth] validatePassword failed', validationError);
          return null;
        }
      };

      const confirmCreateAccount = () =>
        new Promise<boolean>((resolve) => {
          Alert.alert(
            'Create account?',
            'No account was found for this email and password. Do you want to create one now?',
            [
              {
                text: 'Cancel',
                style: 'cancel',
                onPress: () => resolve(false),
              },
              {
                text: 'Create account',
                onPress: () => resolve(true),
              },
            ],
            { cancelable: false }
          );
        });

      const createAccount = async () => {
        const passwordPolicyMessage = await getPasswordPolicyMessage();
        if (passwordPolicyMessage) {
          Alert.alert(GENERIC_AUTH_ERROR_TITLE, passwordPolicyMessage);
          return;
        }

        try {
          await createUserWithEmailAndPassword(auth, normalizedEmail, password);
        } catch (createError: unknown) {
          const createErrorCode = getAuthErrorCode(createError);
          const passwordPolicyMessage = await getPasswordPolicyMessage();

          if (createErrorCode === 'auth/email-already-in-use') {
            Alert.alert(
              'Account exists',
              'An account already exists for this email. Use the correct password, or continue with Google if that is how you originally signed in.'
            );
          } else if (createErrorCode === 'auth/invalid-email') {
            Alert.alert(GENERIC_AUTH_ERROR_TITLE, 'Please enter a valid email address.');
          } else if (createErrorCode === 'auth/weak-password' && passwordPolicyMessage) {
            Alert.alert(GENERIC_AUTH_ERROR_TITLE, passwordPolicyMessage);
          } else if (createErrorCode === 'auth/too-many-requests') {
            Alert.alert(
              GENERIC_AUTH_ERROR_TITLE,
              'Too many attempts. Please wait a moment and try again.'
            );
          } else if (isNetworkError(createError)) {
            Alert.alert(
              GENERIC_AUTH_ERROR_TITLE,
              'Network error. Please check your connection and try again.'
            );
          } else if (passwordPolicyMessage) {
            Alert.alert(GENERIC_AUTH_ERROR_TITLE, passwordPolicyMessage);
          } else {
            Alert.alert(
              GENERIC_AUTH_ERROR_TITLE,
              'Failed to continue with email. Please try again.'
            );
          }

          throw createError;
        }
      };

      try {
        await signInWithEmailAndPassword(auth, normalizedEmail, password);
      } catch (error: unknown) {
        const errorCode = getAuthErrorCode(error);

        if (errorCode === 'auth/user-not-found' || errorCode === 'auth/invalid-credential') {
          const shouldCreateAccount = await confirmCreateAccount();
          if (!shouldCreateAccount) {
            return;
          }

          await createAccount();
          return;
        }

        if (errorCode === 'auth/wrong-password') {
          Alert.alert(GENERIC_AUTH_ERROR_TITLE, 'Incorrect email or password.');
        } else if (errorCode === 'auth/invalid-email') {
          Alert.alert(GENERIC_AUTH_ERROR_TITLE, 'Please enter a valid email address.');
        } else if (errorCode === 'auth/too-many-requests') {
          Alert.alert(
            GENERIC_AUTH_ERROR_TITLE,
            'Too many attempts. Please wait a moment and try again.'
          );
        } else if (isNetworkError(error)) {
          Alert.alert(
            GENERIC_AUTH_ERROR_TITLE,
            'Network error. Please check your connection and try again.'
          );
        } else {
          Alert.alert(GENERIC_AUTH_ERROR_TITLE, 'Failed to continue with email. Please try again.');
        }

        throw error;
      }
    },
    [isFirebaseReady]
  );

  const signOutUser = useCallback(async () => {
    console.log('[auth] signOutUser');
    if (!isFirebaseReady) {
      setUser(null);
      return;
    }
    try {
      const auth = getFirebaseAuth();
      const currentUser = auth.currentUser;

      // Check if user signed in with Google
      const isGoogleUser = currentUser?.providerData.some(
        (provider) => provider.providerId === 'google.com'
      );

      if (isGoogleUser) {
        // Sign out from Google
        try {
          await GoogleAuth.signOut();
        } catch (e) {
          console.log('[auth] GoogleAuth.signOut failed (may not be signed in):', e);
        }
      }

      // Scheduled notifications carry this account's subscriptions and amounts:
      // don't leave them to appear on the next user's lock screen. Renewal
      // reminders are scheduled again on the next sign-in.
      blockDigests(true); // no new summaries until the next sign-in
      await cancelDigests().catch(() => {}); // also stops a pass still running
      await cancelAllNotifications().catch(() => {});
      // Receipts viewed on this phone stay in its caches otherwise.
      await clearAttachmentCache();

      // Sign out from Firebase
      await signOut(auth);
    } catch (e) {
      blockDigests(false); // still signed in: keep summaries working
      throw new Error(getFirestoreErrorMessage(e));
    }
  }, [isFirebaseReady]);

  const setReminderDays = useCallback(
    async (days: number) => {
      const safeDays = Math.max(0, Math.min(14, Math.round(days)));
      setSettings((prev) => ({ ...prev, remindDaysBeforeBilling: safeDays }));

      if (!isFirebaseReady || !user) return;

      try {
        const userRef = doc(firestore, 'users', user.uid);
        await updateDoc(userRef, {
          'settings.remindDaysBeforeBilling': safeDays,
        });
      } catch (e) {
        console.log('[auth] setReminderDays update failed', e);
      }
    },
    [isFirebaseReady, user]
  );

  const setCurrency = useCallback(
    async (currency: string) => {
      // Validate currency is a valid ISO-4217 code from our allowed list
      const isValidCurrency = CURRENCIES.some((c) => c.code === currency);
      if (!isValidCurrency) {
        console.warn(
          `[auth] setCurrency: invalid currency code "${currency}". Must be a valid ISO-4217 code.`
        );
        return;
      }

      try {
        // Budgets are amounts in the default currency: convert them once so
        // a $60 budget becomes about €55 rather than silently meaning €60.
        const previous = settingsRef.current;
        const budgets = convertBudgets(previous.budgets, previous.currency, currency);
        setSettings((prev) => ({ ...prev, currency, budgets }));

        if (!isFirebaseReady || !user) return;

        const userRef = doc(firestore, 'users', user.uid);
        await updateDoc(userRef, {
          'settings.currency': currency,
          ...(budgets !== previous.budgets && { 'settings.budgets': budgets }),
        });
      } catch (e) {
        console.log('[auth] setCurrency update failed', e);
      }
    },
    [isFirebaseReady, user]
  );

  const setDateFormat = useCallback(
    async (format: DateFormatId) => {
      // Validate format is a valid option
      const isValidFormat = DATE_FORMAT_OPTIONS.some((o) => o.id === format);
      if (!isValidFormat) {
        console.warn(
          `[auth] setDateFormat: invalid format "${format}". Must be a valid DateFormatId.`
        );
        return;
      }

      try {
        setSettings((prev) => ({ ...prev, dateFormat: format }));

        if (!isFirebaseReady || !user) return;

        const userRef = doc(firestore, 'users', user.uid);
        await updateDoc(userRef, {
          'settings.dateFormat': format,
        });
      } catch (e) {
        console.log('[auth] setDateFormat update failed', e);
      }
    },
    [isFirebaseReady, user]
  );

  /**
   * Save budgets. Applied locally right away; if the write is rejected the
   * previous budgets are restored and the error is rethrown so callers can
   * report it and let the user retry. (While offline, Firestore keeps the
   * write queued and this promise pending until it reaches the server.)
   */
  const setBudgets = useCallback(
    async (next: Budgets) => {
      const budgets = normalizeBudgets(next);
      const previous = settingsRef.current.budgets;
      setSettings((prev) => ({ ...prev, budgets }));

      if (!isFirebaseReady || !user) return;

      try {
        const userRef = doc(firestore, 'users', user.uid);
        await updateDoc(userRef, { 'settings.budgets': budgets });
      } catch (e) {
        console.log('[auth] setBudgets update failed', e);
        setSettings((prev) => ({
          ...prev,
          budgets: restoreBudgetsAfterFailedSave(prev.budgets, budgets, previous),
        }));
        throw e;
      }
    },
    [isFirebaseReady, user]
  );

  /** Save the weekly digest setting; restored if the write is rejected. */
  const setWeeklyDigest = useCallback(
    async (next: DigestSettings) => {
      const weeklyDigest = normalizeDigest(next);
      const previous = settingsRef.current.weeklyDigest;
      setSettings((prev) => ({ ...prev, weeklyDigest }));

      if (!isFirebaseReady || !user) return;

      try {
        const userRef = doc(firestore, 'users', user.uid);
        await updateDoc(userRef, { 'settings.weeklyDigest': weeklyDigest });
      } catch (e) {
        console.log('[auth] setWeeklyDigest update failed', e);
        setSettings((prev) =>
          prev.weeklyDigest === weeklyDigest ? { ...prev, weeklyDigest: previous } : prev
        );
        throw e;
      }
    },
    [isFirebaseReady, user]
  );

  // Only switching Premium off: the rules let a user's own client do that, but
  // never switch it on, which only the purchase check on the server does.
  const resetPremiumForTesting = useCallback(async () => {
    setIsPremium(false);
    if (!isFirebaseReady || !user) return;
    const userRef = doc(firestore, 'users', user.uid);
    await updateDoc(userRef, { isPremium: false, premiumUpdatedAt: serverTimestamp() });
  }, [isFirebaseReady, user]);

  const markOnboardingComplete = useCallback(async () => {
    setHasCompletedOnboarding(true);
    try {
      await AsyncStorage.setItem(ONBOARDING_KEY, '1');
    } catch (e) {
      console.log('[auth] markOnboardingComplete failed', e);
    }
  }, []);

  return useMemo(
    () => ({
      user,
      isReady,
      isFirebaseReady,
      isPremium,
      settings,
      signOutUser,
      signInWithGoogle,
      signInWithEmailPassword,
      setReminderDays,
      setCurrency,
      setDateFormat,
      setBudgets,
      setWeeklyDigest,
      resetPremiumForTesting,
      markOnboardingComplete,
      hasCompletedOnboarding,
    }),
    [
      user,
      isReady,
      isFirebaseReady,
      isPremium,
      settings,
      signOutUser,
      signInWithGoogle,
      signInWithEmailPassword,
      setReminderDays,
      setCurrency,
      setDateFormat,
      setBudgets,
      setWeeklyDigest,
      resetPremiumForTesting,
      markOnboardingComplete,
      hasCompletedOnboarding,
    ]
  );
});
