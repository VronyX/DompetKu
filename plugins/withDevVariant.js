// Config plugin: give the debug (development) build its own app ID and name,
// so it can be installed NEXT TO the release app on the same phone:
//   release: com.vronyx.dompetku      "Dompetku"      (real data)
//   debug:   com.vronyx.dompetku.dev  "Dompetku Dev"  (test data)
// Each app has its own SQLite database, because Android keeps data per app ID.
// Google sign-in for the debug build needs its own Android OAuth client
// (package com.vronyx.dompetku.dev + the debug keystore SHA-1).
// `npm run android` passes --app-id so Expo CLI opens the .dev app.
const { withAppBuildGradle } = require('expo/config-plugins');

const MARKER = '// dompetku-dev-variant';

const DEV_SETTINGS = `
            applicationIdSuffix ".dev" ${MARKER}
            resValue "string", "app_name", "Dompetku Dev"`;

function addDevVariant(gradle) {
  if (gradle.includes(MARKER)) return gradle; // already applied

  const debugBuildType = /(buildTypes \{\s*debug \{\s*signingConfig signingConfigs\.debug)/;
  if (!debugBuildType.test(gradle)) {
    throw new Error('withDevVariant: debug buildType not found in app/build.gradle');
  }
  return gradle.replace(debugBuildType, `$1${DEV_SETTINGS}`);
}

module.exports = function withDevVariant(config) {
  return withAppBuildGradle(config, (cfg) => {
    cfg.modResults.contents = addDevVariant(cfg.modResults.contents);
    return cfg;
  });
};
