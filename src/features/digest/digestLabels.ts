import type { DigestSettings } from './digestSettings';
import { appLocale, t } from '@/src/i18n';

/** "Sun" or "Sunday" in the device locale (0 = Sunday). */
export const dayName = (weekday: number, style: 'short' | 'long') =>
  // January 4, 2026 was a Sunday.
  new Date(2026, 0, 4 + weekday).toLocaleDateString(appLocale(), { weekday: style });

/** "6:00 PM" or "18:00", following the device. */
export const digestTimeLabel = (hour: number, minute: number) =>
  new Date(2026, 0, 4, hour, minute).toLocaleTimeString(appLocale(), {
    hour: 'numeric',
    minute: '2-digit',
  });

/** "Sun · 6:00 PM", or "Off". */
export function digestSummary(digest: DigestSettings) {
  return digest.enabled
    ? `${dayName(digest.weekday, 'short')} · ${digestTimeLabel(digest.hour, digest.minute)}`
    : t('settings.off');
}
