/** Recurr's legal pages (sign-in and About). */
export const TERMS_URL = 'https://privacy-policies-psi.vercel.app/recurr/terms';
export const PRIVACY_URL = 'https://privacy-policies-psi.vercel.app/recurr/privacy';

/**
 * The app icon's background gradient, top to bottom, sampled from the icon
 * itself so a screen drawn with it matches the icon and the splash exactly.
 */
export const BRAND_GRADIENT = {
  colors: ['#6366F1', '#625DF2', '#614FF4', '#5F41F7', '#5E38F8'],
  locations: [0, 0.25, 0.5, 0.75, 1],
} as const;
