import type { ConfigContext, ExpoConfig } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'VOS General Service Monitoring',
  slug: 'vos-general-service-monitoring-app',
  scheme: 'vosgsm',
  version: '1.0.5',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'light',
  ios: {
    supportsTablet: true,
    bundleIdentifier: 'com.vos.generalservicemonitoring',
  },
  android: {
    package: 'com.vos.generalservicemonitoring',
    permissions: ['RECEIVE_BOOT_COMPLETED'],
    adaptiveIcon: {
      backgroundColor: '#0B1F3A',
      foregroundImage: './assets/android-icon-foreground.png',
    },
    predictiveBackGestureEnabled: false,
  },
  web: {
    bundler: 'metro',
    output: 'server',
    favicon: './assets/favicon.png',
  },
  plugins: [
    'expo-router',
    'expo-secure-store',
    'expo-font',
    [
      'expo-splash-screen',
      {
        image: './assets/splash-icon.png',
        imageWidth: 200,
        backgroundColor: '#0B1F3A',
      },
    ],
    [
      'expo-location',
      {
        locationAlwaysAndWhenInUsePermission:
          'VOS General Service Monitoring requires GPS to remain active even when the screen is locked while you are timed in.',
        locationWhenInUsePermission:
          'VOS General Service Monitoring requires GPS access to verify your location on Time In and track movements during duty.',
        isAndroidForegroundServiceEnabled: true,
        isAndroidBackgroundLocationEnabled: true,
        isIosBackgroundLocationEnabled: true,
      },
    ],
    [
      'expo-image-picker',
      {
        photosPermission: 'Allow VOS General Service Monitoring to attach photos to service activities.',
        cameraPermission: 'Allow VOS General Service Monitoring to capture activity photos.',
      },
    ],
    [
      'expo-local-authentication',
      {
        faceIDPermission: 'Allow VOS General Service Monitoring to use Face ID or Fingerprint to sign you in.',
      },
    ],
    [
      'expo-build-properties',
      {
        android: {
          usesCleartextTraffic: true,
          enableMinifyInReleaseBuilds: true,
          enableShrinkResourcesInReleaseBuilds: true,
          enablePngCrunchInReleaseBuilds: true,
          useLegacyPackaging: true,
          enableBundleCompression: true,
        },
      },
    ],
  ],
  extra: {
    authDisabled: process.env.NEXT_PUBLIC_AUTH_DISABLED === 'true',
    apiBaseUrl: process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://vtc:8093',
    springApiBaseUrl: process.env.SPRING_API_BASE_URL ?? 'http://vtc:8089',
    cookieSecure: process.env.COOKIE_SECURE === 'true',
    directusBaseUrl:
      process.env.NEXT_PUBLIC_API_BASE_URL ?? process.env.DIRECTUS_BASE_URL ?? 'http://vtc:8093',
    directusStaticToken: process.env.DIRECTUS_STATIC_TOKEN ?? '',
    directusInvoicePdfFolderId: process.env.DIRECTUS_INVOICE_PDF_FOLDER_ID ?? '',
  },
});
