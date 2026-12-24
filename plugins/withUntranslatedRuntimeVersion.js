const { AndroidConfig, Updates, withAndroidManifest } = require('expo/config-plugins');

const RUNTIME_VERSION = 'expo.modules.updates.EXPO_RUNTIME_VERSION';

/**
 * Writes the runtime version itself into AndroidManifest.xml. Expo puts it in
 * a string resource, and Google Play's automatic translation replaces those
 * when it delivers the app: 1.3.0 reached phones saying 1.0.0, so they never
 * got its OTA updates.
 */
module.exports = function withUntranslatedRuntimeVersion(config) {
  return withAndroidManifest(config, async (config) => {
    const manifest = config.modResults;
    // Expo's own value has to be there already, or it would replace this one.
    if (!AndroidConfig.Manifest.getMainApplicationMetaDataValue(manifest, RUNTIME_VERSION)) {
      throw new Error(`${RUNTIME_VERSION} isn't in AndroidManifest.xml yet`);
    }
    const version = await Updates.getRuntimeVersionNullableAsync(
      config.modRequest.projectRoot,
      config,
      'android'
    );
    if (!version) throw new Error('No runtime version in app.config.js');
    AndroidConfig.Manifest.addMetaDataItemToMainApplication(
      AndroidConfig.Manifest.getMainApplicationOrThrow(manifest),
      RUNTIME_VERSION,
      version
    );
    return config;
  });
};
