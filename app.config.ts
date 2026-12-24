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

/**
 * Winter icons (snow on the mark) ship in the builds made for the season. For the usual icons build
 * with ILMIFY_ICON=classic.
 */
const winter = process.env.ILMIFY_ICON !== 'classic';
const icon = (name: string) => `./assets/brand/${name}${winter ? '-winter' : ''}`;
/** The student app talks in the speaking rooms; the other two never use the microphone. */
const speaks = variant === 'student' || variant === 'all';
const micText = speaks ? 'Speaking xonalarida sheriklaringiz bilan gaplashish uchun mikrofon kerak.' : (false as const);
/** Filled once the project is linked to EAS (`eas init`); server push needs it. */
const easProjectId = process.env.EAS_PROJECT_ID;

export default ({ config }: ConfigContext): ExpoConfig => {
  const m = META[variant];
  return {
    ...config,
    name: m.name,
    slug: m.slug,
    version: '1.1.0',
    orientation: 'portrait',
    icon: `${icon('icon')}-${variant}.png`,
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
        foregroundImage: `${icon('adaptive-fg')}.png`,
        backgroundImage: `${icon('adaptive-bg')}-${variant}.png`,
      },
      predictiveBackGestureEnabled: false,
      // Calls inside a WebView also set the phone's audio mode.
      ...(speaks ? { permissions: ['android.permission.MODIFY_AUDIO_SETTINGS'] } : {}),
    },
    web: {
      output: 'single',
      favicon: './assets/brand/favicon.png',
    },
    plugins: [
      'expo-router',
      'expo-secure-store',
      ['expo-audio', { microphonePermission: micText, recordAudioAndroid: speaks, enableBackgroundPlayback: false }],
      [
        'expo-notifications',
        {
          icon: './assets/brand/notification-icon.png',
          color: m.splash,
          defaultChannel: 'ilmify',
          sounds: ['./assets/sounds/ilmify_notify.wav'],
        },
      ],
      [
        'expo-splash-screen',
        { backgroundColor: m.splash, image: './assets/brand/splash-emblem.png', imageWidth: 120 },
      ],
      [
        'expo-location',
        {
          locationWhenInUsePermission:
            variant === 'student'
              ? "Jonli xaritani yoqsangiz, guruhdoshlaringiz qayerda ekaningizni ko'radi. Joylashuv faqat ilova ochiq paytda olinadi."
              : variant === 'teacher'
                ? "Ish joyiga kelganingizni tasdiqlash uchun joylashuvingiz o'quv markazi manzili bilan solishtiriladi."
                : "O'quvchi jonli xaritada guruhdoshlariga ko'rinishi, ustoz esa ishga kelganini tasdiqlashi uchun joylashuv kerak.",
        },
      ],
      [
        'expo-image-picker',
        {
          cameraPermission: speaks
            ? 'Kelganingizni tasdiqlovchi selfi, profil rasmi va speaking suhbatida video uchun kamera kerak.'
            : 'Kelganingizni tasdiqlovchi selfi va profil rasmi uchun kamera kerak.',
          photosPermission: 'Profil rasmini galereyadan tanlash uchun ruxsat kerak.',
          microphonePermission: micText,
        },
      ],
    ],
    experiments: {
      typedRoutes: true,
      reactCompiler: true,
    },
    extra: {
      variant,
      ...(easProjectId ? { eas: { projectId: easProjectId } } : {}),
      apiUrl: process.env.EXPO_PUBLIC_API_URL || 'https://api.ilmify-edu.uz',
    },
  };
};
