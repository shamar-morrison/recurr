import { router } from 'expo-router';
import { useCallback, useRef } from 'react';
import { Alert } from 'react-native';

import { useAuth } from '@/src/features/auth/AuthProvider';
import { listSubscriptions } from '@/src/features/subscriptions/subscriptionsRepo';
import { shareCalendar } from './exportCalendar';
import { EXPORT_MONTHS } from './ics';
import { t } from '@/src/i18n';

/** Premium: explain the snapshot, then share upcoming charges as an .ics file. */
export function useCalendarExport() {
  const { isPremium, user } = useAuth();
  const busy = useRef(false);

  const run = useCallback(async () => {
    if (!user || busy.current) return;
    busy.current = true;
    try {
      // Falls back to this device's copy when offline.
      const subs = await listSubscriptions(user.uid);
      if ((await shareCalendar(subs)) === 'empty')
        Alert.alert(
          t('calendar.nothingToExport'),
          t('calendar.nothingDue', { count: EXPORT_MONTHS })
        );
    } catch (e) {
      console.error('Calendar export failed:', e);
      Alert.alert(t('calendar.exportFailed'), t('calendar.exportFailedBody'));
    } finally {
      busy.current = false;
    }
  }, [user]);

  return useCallback(() => {
    if (!isPremium) {
      router.push('/paywall');
      return;
    }
    Alert.alert(t('calendar.exportTitle'), t('calendar.exportBody', { count: EXPORT_MONTHS }), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('calendar.exportButton'), onPress: () => void run() },
    ]);
  }, [isPremium, run]);
}
