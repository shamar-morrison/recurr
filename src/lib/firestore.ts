import { FirebaseError } from 'firebase/app';
import { t } from '@/src/i18n';

// Error message mapping for user-friendly feedback
export const getFirestoreErrorMessage = (error: unknown): string => {
  if (error instanceof FirebaseError) {
    switch (error.code) {
      case 'permission-denied':
        return t('firestoreErrors.permission');
      case 'unavailable':
        return t('firestoreErrors.network');
      case 'not-found':
        return t('firestoreErrors.notFound');
      case 'deadline-exceeded':
        return t('firestoreErrors.timeout');
      case 'resource-exhausted':
        return t('firestoreErrors.tooMany');
      case 'invalid-argument':
        return t('firestoreErrors.unableToSave');
      case 'unauthenticated':
        return t('firestoreErrors.signIn');
      default:
        return t('firestoreErrors.generic');
    }
  }
  if (error instanceof Error) {
    return error.message;
  }
  return t('firestoreErrors.unexpected');
};
