const fs = require('fs');
const path = require('path');
const {
  withAndroidManifest,
  withDangerousMod,
  withGradleProperties,
  withProjectBuildGradle,
} = require('@expo/config-plugins');

const AGP9_BUILD_CONFIG_SNIPPET = [
  '// Enable BuildConfig for Android library subprojects (e.g. react-native-ble-plx) on AGP 9',
  'subprojects { subproject ->',
  '  subproject.plugins.withId("com.android.library") {',
  '    subproject.android.buildFeatures.buildConfig = true',
  '  }',
  '}',
  '',
].join('\n');

function ensurePermission(manifest, permissionName, extraAttrs = {}) {
  if (!manifest['uses-permission']) {
    manifest['uses-permission'] = [];
  }
  const existing = manifest['uses-permission'].find(
    (entry) => entry?.$?.['android:name'] === permissionName
  );
  if (existing) {
    existing.$ = {
      ...existing.$,
      ...extraAttrs,
    };
    return;
  }
  manifest['uses-permission'].push({
    $: {
      'android:name': permissionName,
      ...extraAttrs,
    },
  });
}

function ensureQueryPackage(manifest, packageName) {
  if (!manifest.queries) {
    manifest.queries = [{}];
  }
  const queryBlock = manifest.queries[0];
  if (!queryBlock.package) {
    queryBlock.package = [];
  }
  const exists = queryBlock.package.some(
    (pkg) => pkg?.$?.['android:name'] === packageName
  );
  if (!exists) {
    queryBlock.package.push({
      $: { 'android:name': packageName },
    });
  }
}

const withArgonFitAndroid = (config) => {
  config = withGradleProperties(config, (modConfig) => {
    modConfig.modResults = modConfig.modResults.filter(
      (item) =>
        !(
          item.type === 'property' &&
          item.key === 'android.defaults.buildfeatures.buildconfig'
        )
    );

    const minSdkKey = 'android.minSdkVersion';
    const existingMinSdk = modConfig.modResults.find(
      (item) => item.type === 'property' && item.key === minSdkKey
    );
    if (existingMinSdk) {
      existingMinSdk.value = '26';
    } else {
      modConfig.modResults.push({
        type: 'property',
        key: minSdkKey,
        value: '26',
      });
    }
    return modConfig;
  });

  config = withProjectBuildGradle(config, (modConfig) => {
    if (
      modConfig.modResults.language === 'groovy' &&
      !modConfig.modResults.contents.includes('subproject.android.buildFeatures.buildConfig = true')
    ) {
      const target = 'apply plugin: "expo-root-project"';
      if (modConfig.modResults.contents.includes(target)) {
        modConfig.modResults.contents = modConfig.modResults.contents.replace(
          target,
          `${AGP9_BUILD_CONFIG_SNIPPET}${target}`
        );
      }
    }
    return modConfig;
  });

  config = withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const hcManifestPath = path.join(
        modConfig.modRequest.projectRoot,
        'node_modules/react-native-health-connect/android/src/main/AndroidManifest.xml'
      );
      if (fs.existsSync(hcManifestPath)) {
        const raw = fs.readFileSync(hcManifestPath, 'utf8');
        const patched = raw.replace(/\s*package="dev\.matinzd\.healthconnect"/g, '');
        if (patched !== raw) {
          fs.writeFileSync(hcManifestPath, patched, 'utf8');
        }
      }
      return modConfig;
    },
  ]);

  config = withAndroidManifest(config, (modConfig) => {
    const manifest = modConfig.modResults.manifest;

    if (!manifest.$['xmlns:tools']) {
      manifest.$['xmlns:tools'] = 'http://schemas.android.com/tools';
    }

    ensurePermission(manifest, 'android.permission.BLUETOOTH', {
      'android:maxSdkVersion': '30',
    });
    ensurePermission(manifest, 'android.permission.BLUETOOTH_ADMIN', {
      'android:maxSdkVersion': '30',
    });
    ensurePermission(manifest, 'android.permission.ACCESS_FINE_LOCATION', {
      'android:maxSdkVersion': '30',
    });
    ensurePermission(manifest, 'android.permission.BLUETOOTH_SCAN', {
      'android:usesPermissionFlags': 'neverForLocation',
      'tools:targetApi': 's',
    });
    ensurePermission(manifest, 'android.permission.BLUETOOTH_CONNECT');

    ensureQueryPackage(manifest, 'com.google.android.apps.healthdata');
    ensureQueryPackage(manifest, 'com.huami.watch.hmwatchmanager');

    return modConfig;
  });

  return config;
};

module.exports = withArgonFitAndroid;
