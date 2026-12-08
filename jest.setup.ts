/**
 * Global Jest setup: replaces native / network-backed modules with in-memory
 * fakes so pure app logic can be tested without a device or Firebase.
 */

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

// Tests run against the local AsyncStorage path of the repos, never Firestore.
jest.mock('@/src/lib/firebase', () => ({
  isFirebaseConfigured: () => false,
  firebaseApp: {},
  firestore: {},
  getFirebaseAuth: jest.fn(),
  getFirebaseFunctions: jest.fn(),
  getFirebaseStorage: jest.fn(),
  timestampToMillis: (v: unknown) => (typeof v === 'number' ? v : 0),
  maybeConnectEmulators: jest.fn(),
}));

// The SDK ships ESM Jest can't load; with Firebase unconfigured it is never called.
jest.mock('firebase/firestore', () => {
  const stub = () =>
    jest.fn(() => {
      throw new Error('Firestore should not be called in unit tests');
    });
  return {
    addDoc: stub(),
    collection: stub(),
    deleteDoc: stub(),
    deleteField: stub(),
    doc: stub(),
    getDoc: stub(),
    getDocs: stub(),
    orderBy: stub(),
    query: stub(),
    setDoc: stub(),
    where: stub(),
  };
});

jest.mock('firebase/storage', () => {
  const stub = () =>
    jest.fn(() => {
      throw new Error('Storage should not be called in unit tests');
    });
  return {
    deleteObject: stub(),
    getDownloadURL: stub(),
    ref: stub(),
    uploadBytesResumable: stub(),
  };
});

jest.mock('expo-router', () => ({
  router: { navigate: jest.fn(), push: jest.fn(), back: jest.fn() },
  useFocusEffect: jest.fn(),
}));

jest.mock('expo-notifications', () => {
  let counter = 0;
  return {
    setNotificationHandler: jest.fn(),
    setNotificationCategoryAsync: jest.fn(async () => null),
    getPermissionsAsync: jest.fn(async () => ({
      status: 'granted',
      granted: true,
      canAskAgain: true,
    })),
    requestPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
    scheduleNotificationAsync: jest.fn(async () => `notif-${++counter}`),
    cancelScheduledNotificationAsync: jest.fn(async () => undefined),
    cancelAllScheduledNotificationsAsync: jest.fn(async () => undefined),
    getAllScheduledNotificationsAsync: jest.fn(async () => []),
    addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
    getLastNotificationResponseAsync: jest.fn(async () => null),
    clearLastNotificationResponseAsync: jest.fn(async () => undefined),
    setNotificationChannelAsync: jest.fn(async () => null),
    SchedulableTriggerInputTypes: { DATE: 'date' },
    AndroidImportance: { HIGH: 4 },
  };
});

jest.mock('expo-localization', () => ({
  getLocales: jest.fn(() => [{ languageTag: 'en-US', languageCode: 'en' }]),
}));

// FlashList measures its views to lay rows out, which the test renderer can't:
// give it a phone-sized list and rows of a fixed height. (The package's own
// jestSetup swaps in a RecyclerView that 2.0.2 doesn't export.)
jest.mock('@shopify/flash-list/dist/recyclerview/utils/measureLayout', () => {
  const actual = jest.requireActual('@shopify/flash-list/dist/recyclerview/utils/measureLayout');
  const size = (width: number, height: number) => jest.fn(() => ({ x: 0, y: 0, width, height }));
  return {
    ...actual,
    measureParentSize: size(400, 900),
    measureFirstChildLayout: size(400, 900),
    measureItemLayout: size(400, 100),
  };
});
