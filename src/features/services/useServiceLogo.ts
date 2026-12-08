// ─────────────────────────────────────────────────────────────────────────────
// useServiceLogo - Simple URL generator (no pre-validation)
// ─────────────────────────────────────────────────────────────────────────────
//
// Why no validation?
// - HEAD requests are unreliable on mobile (CORS, redirects, etc.)
// - GET requests for validation download entire images = slow + expensive
// - expo-image handles errors gracefully with onError callback
// - This approach is simpler, faster, and more reliable
//

const LOGO_DEV_TOKEN = process.env.EXPO_PUBLIC_LOGO_DEV_PUBLISHABLE_KEY;

export type LogoTheme = 'light' | 'dark';

/**
 * The logo.dev URL for a domain. WebP keeps transparency (logo.dev's default
 * JPG puts every logo on a white square); `theme` adjusts logo colours to show
 * on the app's background; `fallback=404` fails instead of sending logo.dev's
 * monogram, so the app shows its own letter tile.
 */
export function getLogoUrl(domain: string, theme: LogoTheme): string | null {
  if (!LOGO_DEV_TOKEN) {
    return null;
  }
  return `https://img.logo.dev/${domain}?token=${LOGO_DEV_TOKEN}&format=webp&theme=${theme}&fallback=404`;
}

/**
 * Logos whose artwork leaves a wide empty margin in logo.dev's image, with how
 * much larger to draw them so they match the rest. Measured from the images
 * (December 2026): most logos fill 80–100% of their image, Netflix's N 38%,
 * Shudder's and Peloton's 61%. All are centred, so scaling from the middle
 * works, and the dark versions are the same shape.
 */
const LOGO_ZOOM: Record<string, number> = {
  'netflix.com': 2.2,
  'shudder.com': 1.3,
  'onepeloton.com': 1.3,
};

/** How much larger to draw a domain's logo; 1 for most. */
export function logoZoom(domain: string | undefined): number {
  return (domain && LOGO_ZOOM[domain]) || 1;
}

type UseServiceLogoResult = {
  /** The logo URL to try loading, or null if no domain/token */
  logoUrl: string | null;
};

/**
 * Hook to get a service logo URL from logo.dev.
 *
 * This hook does NOT pre-validate the URL. Instead:
 * - It returns the URL immediately
 * - The ServiceLogo component uses expo-image's onError to fall back
 *
 * This approach is more reliable because:
 * - No extra network requests for validation
 * - expo-image has built-in caching (disk + memory)
 * - Works offline once cached by expo-image
 */
export function useServiceLogo(domain: string | undefined, theme: LogoTheme): UseServiceLogoResult {
  if (!domain || !LOGO_DEV_TOKEN) {
    return { logoUrl: null };
  }

  return { logoUrl: getLogoUrl(domain, theme) };
}
