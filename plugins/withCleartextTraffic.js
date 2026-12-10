const { withAndroidManifest } = require('expo/config-plugins');

/**
 * Release Android builds block plain http:// by default. Test builds (APP_ENV other than
 * "production") talk to a development server over http, so they allow it; production builds
 * keep the default and must use an https API URL.
 */
module.exports = function withCleartextTraffic(config) {
  if (process.env.APP_ENV === 'production') return config;
  return withAndroidManifest(config, (manifestConfig) => {
    const application = manifestConfig.modResults.manifest.application?.[0];
    if (application) application.$['android:usesCleartextTraffic'] = 'true';
    return manifestConfig;
  });
};
