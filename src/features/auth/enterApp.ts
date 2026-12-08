import { router } from 'expo-router';

/**
 * After signing in: into the app, leaving nothing behind it, so Back on the
 * home screen can't return to onboarding or the sign-in screen.
 */
export function enterApp() {
  if (router.canDismiss()) router.dismissAll();
  router.replace('/');
}
