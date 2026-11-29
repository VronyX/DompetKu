// Config plugin: sign release builds with our own keystore instead of debug.keystore.
// The keystore and its passwords live OUTSIDE the repo; Gradle reads them from
// ~/.gradle/gradle.properties (DOMPETKU_STORE_FILE, DOMPETKU_STORE_PASSWORD,
// DOMPETKU_KEY_ALIAS, DOMPETKU_KEY_PASSWORD).
// If those properties are missing, debug builds still work, but a release build
// fails ("Keystore file not set") instead of silently using the debug key.
const { withAppBuildGradle } = require('expo/config-plugins');

const MARKER = '// dompetku-release-signing';

const RELEASE_SIGNING_CONFIG = `
        release { ${MARKER}
            if (project.hasProperty('DOMPETKU_STORE_FILE')) {
                storeFile file(DOMPETKU_STORE_FILE)
                storePassword DOMPETKU_STORE_PASSWORD
                keyAlias DOMPETKU_KEY_ALIAS
                keyPassword DOMPETKU_KEY_PASSWORD
            }
        }`;

function addReleaseSigning(gradle) {
  if (gradle.includes(MARKER)) return gradle; // already applied

  // 1. The release build type: use signingConfigs.release instead of .debug.
  const releaseBuildType = /(buildTypes \{[\s\S]*?release \{[\s\S]*?)signingConfig signingConfigs\.debug/;
  if (!releaseBuildType.test(gradle)) {
    throw new Error('withReleaseSigning: release buildType not found in app/build.gradle');
  }
  gradle = gradle.replace(releaseBuildType, '$1signingConfig signingConfigs.release');

  // 2. Add the release signing config next to the debug one.
  if (!gradle.includes('signingConfigs {')) {
    throw new Error('withReleaseSigning: signingConfigs block not found in app/build.gradle');
  }
  return gradle.replace('signingConfigs {', `signingConfigs {${RELEASE_SIGNING_CONFIG}`);
}

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    cfg.modResults.contents = addReleaseSigning(cfg.modResults.contents);
    return cfg;
  });
};
