/**
 * Pages where users manage or cancel a subscription, by service id (see
 * services.ts). Each link was opened in a browser when added (2026-12-03)
 * and reached the service's own page, usually its sign-in page, which
 * returns to subscription management. Services not listed (or whose pages
 * couldn't be verified, e.g. behind bot protection) fall back to their
 * website.
 */
const APPLE_SUBSCRIPTIONS = 'https://apps.apple.com/account/subscriptions';
const YOUTUBE_MEMBERSHIPS = 'https://www.youtube.com/paid_memberships';
const AMAZON_PRIME = 'https://www.amazon.com/mc';
const GOOGLE_ONE = 'https://one.google.com/storage';

export const CANCEL_LINKS: Record<string, string> = {
  // Streaming
  netflix: 'https://www.netflix.com/cancelplan',
  'disney-plus': 'https://www.disneyplus.com/account/subscription',
  hulu: 'https://secure.hulu.com/account',
  'amazon-prime': AMAZON_PRIME,
  'amazon-prime-video': AMAZON_PRIME,
  'apple-tv-plus': APPLE_SUBSCRIPTIONS,
  'youtube-premium': YOUTUBE_MEMBERSHIPS,
  twitch: 'https://www.twitch.tv/subscriptions',
  // Music & audio
  spotify: 'https://www.spotify.com/account/subscription/',
  'apple-music': APPLE_SUBSCRIPTIONS,
  'youtube-music': YOUTUBE_MEMBERSHIPS,
  'amazon-music': 'https://www.amazon.com/music/settings',
  tidal: 'https://account.tidal.com/subscription',
  audible: 'https://www.audible.com/account/overview',
  // Software, storage & AI
  'icloud-plus': APPLE_SUBSCRIPTIONS,
  'google-one': GOOGLE_ONE,
  'gemini-advanced': GOOGLE_ONE,
  'adobe-creative-cloud': 'https://account.adobe.com/plans',
  dropbox: 'https://www.dropbox.com/account/plan',
  expressvpn: 'https://www.expressvpn.com/subscriptions',
  grammarly: 'https://account.grammarly.com/subscription',
  zoom: 'https://zoom.us/billing',
  // Gaming, news, learning & fitness
  'playstation-plus':
    'https://www.playstation.com/en-us/support/subscriptions/cancel-playstation-plus/',
  'new-york-times': 'https://myaccount.nytimes.com/seg/subscription',
  'coursera-plus': 'https://www.coursera.org/my-purchases',
  skillshare: 'https://www.skillshare.com/settings/payments',
  'linkedin-learning': 'https://www.linkedin.com/mypreferences/d/manage-premium-subscription',
  peloton: 'https://www.onepeloton.com/mymembership',
  strava: 'https://www.strava.com/account',
};
