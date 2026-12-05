import { router } from 'expo-router';
import { useCallback, useRef } from 'react';
import { Alert } from 'react-native';

import { useAuth } from '@/src/features/auth/AuthProvider';
import { listSubscriptions } from '@/src/features/subscriptions/subscriptionsRepo';
import { shareCalendar } from './exportCalendar';
import { EXPORT_MONTHS } from './ics';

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
        Alert.alert('Nothing to export', `No charges are due in the next ${EXPORT_MONTHS} months.`);
    } catch (e) {
      console.error('Calendar export failed:', e);
      Alert.alert('Export failed', 'Unable to export your calendar. Please try again.');
    } finally {
      busy.current = false;
    }
  }, [user]);

  return useCallback(() => {
    if (!isPremium) {
      router.push('/paywall');
      return;
    }
    Alert.alert(
      'Add charges to your calendar',
      `Exports your charges for the next ${EXPORT_MONTHS} months as calendar events. ` +
        "Your calendar won't update on its own. After changing subscriptions, export again " +
        'and delete any events that no longer apply.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Export', onPress: () => void run() },
      ]
    );
  }, [isPremium, run]);
}
