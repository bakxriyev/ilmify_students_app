import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * One codebase, three store apps.
 *
 *   APP_VARIANT=student  → "Ilmify O'quvchi"  (uz.ilmify.student)
 *   APP_VARIANT=teacher  → "Ilmify Ustoz"     (uz.ilmify.teacher)
 *   APP_VARIANT=parent   → "Ilmify Ota-ona"   (uz.ilmify.parent)
 *   (unset)              → "Ilmify" with a role picker on the login screen (development)
 */
type Variant = 'student' | 'teacher' | 'parent' | 'all';

const raw = process.env.APP_VARIANT;
const variant: Variant = raw === 'student' || raw === 'teacher' || raw === 'parent' ? raw : 'all';

const META: Record<Variant, { name: string; slug: string; id: string; scheme: string; splash: string }> = {
  student: { name: "Ilmify O'quvchi", slug: 'ilmify-student', id: 'uz.ilmify.student', scheme: 'ilmify-student', splash: '#2F5BFF' },
  teacher: { name: 'Ilmify Ustoz', slug: 'ilmify-teacher', id: 'uz.ilmify.teacher', scheme: 'ilmify-teacher', splash: '#7C4DFF' },
  parent: { name: 'Ilmify Ota-ona', slug: 'ilmify-parent', id: 'uz.ilmify.parent', scheme: 'ilmify-parent', splash: '#0EA597' },
  all: { name: 'Ilmify', slug: 'ilmify', id: 'uz.ilmify.app', scheme: 'ilmify', splash: '#2F5BFF' },
};

export default ({ config }: ConfigContext): ExpoConfig => {
  const m = META[variant];
  return {
    ...config,
    name: m.name,
    slug: m.slug,
    version: '1.0.0',
    orientation: 'portrait',
    icon: `./assets/brand/icon-${variant}.png`,
    scheme: m.scheme,
    userInterfaceStyle: 'light',
    ios: {
      bundleIdentifier: m.id,
      supportsTablet: true,
      config: { usesNonExemptEncryption: false },
    },
    android: {
      package: m.id,
      adaptiveIcon: {
        foregroundImage: './assets/brand/adaptive-fg.png',
        backgroundImage: `./assets/brand/adaptive-bg-${variant}.png`,
      },
      predictiveBackGestureEnabled: false,
    },
    web: {
      output: 'single',
      favicon: './assets/brand/favicon.png',
    },
    plugins: [
      'expo-router',
      'expo-secure-store',
      [
        'expo-splash-screen',
        { backgroundColor: m.splash, image: './assets/brand/splash-emblem.png', imageWidth: 120 },
      ],
      [
        'expo-location',
        {
          locationWhenInUsePermission:
            "Ish joyiga kelganingizni tasdiqlash uchun joylashuvingiz o'quv markazi manzili bilan solishtiriladi.",
        },
      ],
      [
        'expo-image-picker',
        {
          cameraPermission: 'Kelganingizni tasdiqlovchi selfi va profil rasmi uchun kamera kerak.',
          photosPermission: 'Profil rasmini galereyadan tanlash uchun ruxsat kerak.',
          microphonePermission: false,
        },
      ],
    ],
    experiments: {
      typedRoutes: true,
      reactCompiler: true,
    },
    extra: {
      variant,
      apiUrl: process.env.EXPO_PUBLIC_API_URL || 'https://api.ilmify-edu.uz',
    },
  };
};
