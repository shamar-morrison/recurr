import { CANCEL_LINKS } from '@/src/constants/cancelLinks';
import { getServiceByName } from '@/src/constants/services';
import { t } from '@/src/i18n';

export const APP_STORE_SUBSCRIPTIONS_URL = 'https://apps.apple.com/account/subscriptions';
export const GOOGLE_PLAY_SUBSCRIPTIONS_URL = 'https://play.google.com/store/account/subscriptions';

export interface CancelHelp {
  /** A verified page for managing/cancelling with the service itself. */
  direct: { label: string; url: string } | null;
  /** The service's website, when there's no direct link. */
  website: string | null;
  /** App-store subscription pages (many subscriptions are billed there). */
  stores: { label: string; url: string }[];
}

/**
 * Where a user can cancel a subscription: a verified direct link for known
 * services, otherwise the service's website, plus App Store / Google Play
 * subscription management (current platform first).
 */
export function cancelHelp(
  serviceName: string,
  options: {
    platform: string;
    links?: Record<string, string>;
    customWebsite?: string;
  }
): CancelHelp {
  const { platform, links = CANCEL_LINKS, customWebsite } = options;
  const service = getServiceByName(serviceName);
  const directUrl = service ? links[service.id] : undefined;
  const website = directUrl
    ? null
    : (customWebsite ?? (service?.domain ? `https://${service.domain}` : null));

  const apple = { label: t('subs.billedAppStore'), url: APP_STORE_SUBSCRIPTIONS_URL };
  const google = { label: t('subs.billedGooglePlay'), url: GOOGLE_PLAY_SUBSCRIPTIONS_URL };

  return {
    direct: directUrl
      ? { label: t('subs.cancelOn', { name: service!.name }), url: directUrl }
      : null,
    website,
    stores: platform === 'android' ? [google, apple] : [apple, google],
  };
}
