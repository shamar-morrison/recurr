// Dynamic Expo config (replaces the former static app.json).
//
// `googleServicesFile` resolves to the GOOGLE_SERVICES_JSON file secret on
// EAS Build (exposed as a file path) and falls back to the local, gitignored
// google-services.json for local builds.
/** The middle of the app icon's gradient (#6366F1 at the top to #5E38F8). */
const BRAND_PURPLE = '#614FF4';

module.exports = {
  expo: {
    name: 'Recurr',
    slug: 'recurr',
    version: '1.3.0',
    orientation: 'portrait',
    icon: './assets/images/icon.png',
    scheme: 'recurr',
    userInterfaceStyle: 'automatic',
    newArchEnabled: true,
    ios: {
      supportsTablet: false,
      bundleIdentifier: 'com.horizon.recurr',
      infoPlist: {
        NSUserNotificationsUsageDescription:
          'Recurr sends reminders before your subscriptions renew so you never miss a payment.',
      },
    },
    android: {
      adaptiveIcon: {
        foregroundImage: './assets/images/adaptive-icon.png',
        backgroundColor: BRAND_PURPLE,
      },
      permissions: ['NOTIFICATIONS', 'android.permission.SCHEDULE_EXACT_ALARM'],
      // Photos are chosen with the system photo picker, which needs no access
      // to shared storage; the camera is only for photos of receipts.
      blockedPermissions: [
        'android.permission.READ_EXTERNAL_STORAGE',
        'android.permission.WRITE_EXTERNAL_STORAGE',
        'android.permission.RECORD_AUDIO',
      ],
      softwareKeyboardLayoutMode: 'pan',
      package: 'com.horizon.recurr',
      googleServicesFile: process.env.GOOGLE_SERVICES_JSON ?? './google-services.json',
    },
    web: {
      favicon: './assets/images/favicon.png',
    },
    plugins: [
      ['expo-router'],
      'expo-font',
      'expo-web-browser',
      'react-native-iap',
      'react-native-google-auth',
      'expo-notifications',
      [
        // Android 12+ splash screens are one solid colour with a centred icon:
        // the middle of the icon's gradient, with its white R.
        'expo-splash-screen',
        {
          image: './assets/images/splash-icon.png',
          imageWidth: 200,
          backgroundColor: BRAND_PURPLE,
          dark: { image: './assets/images/splash-icon.png', backgroundColor: BRAND_PURPLE },
        },
      ],
      [
        'expo-localization',
        {
          // Lets Android 13+ users pick Recurr's language in system settings.
          supportedLocales: ['en', 'es', 'pt', 'fr', 'de'],
          // No right-to-left language yet: don't mirror the layout.
          supportsRTL: false,
          // The plugin's default, lost once options are passed: a language
          // change doesn't restart the activity; the app re-reads it on resume.
          allowDynamicLocaleChangesAndroid: true,
        },
      ],
      'expo-background-task',
      [
        'expo-image-picker',
        {
          cameraPermission: 'Recurr uses the camera to take photos of receipts.',
          microphonePermission: false,
        },
      ],
      ['expo-local-authentication', { faceIDPermission: 'Recurr uses Face ID to unlock the app.' }],
      './plugins/withUntranslatedRuntimeVersion',
    ],
    experiments: {
      typedRoutes: true,
      reactCompiler: true,
    },
    extra: {
      router: {},
      eas: {
        projectId: '0052789b-9cff-46e5-bf2a-6d330c38ff4d',
      },
    },
    runtimeVersion: {
      policy: 'appVersion',
    },
    updates: {
      url: 'https://u.expo.dev/0052789b-9cff-46e5-bf2a-6d330c38ff4d',
    },
  },
};
