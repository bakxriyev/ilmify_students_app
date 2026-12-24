import { Stack, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '@/lib/auth';
import { setLang } from '@/lib/i18n';
import { useFeaturesOnce } from '@/lib/lms';
import type { ReactNode } from 'react';
import { VARIANT } from '@/lib/config';
import { ChildProvider } from '@/features/parent/child-context';
import { Entrance } from '@/features/welcome/Entrance';
import { LiveShareHost } from '@/features/live-map/LiveShareHost';
import { NotifyHost } from '@/features/shared/NotifyHost';
import { loadPrefs } from '@/lib/prefs';
import { Snow } from '@/ui/Snow';
import { ToastHost } from '@/features/learn/shared';
import { C } from '@/ui/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});
loadPrefs().catch(() => {});

/** A student of an English-language center sees the whole app in English: set before any screen draws. */
function StudentLang({ children }: { children: ReactNode }) {
  const { f, ready } = useFeaturesOnce();
  if (!ready) return null;
  setLang(f?.english_ui ? 'en' : 'uz');
  return children;
}

/** Snow over the app; a story or an exercise in progress stays clear, a talk too, and the live map has its own. */
function Weather() {
  const seg = useSegments() as string[];
  return seg[0] === 'stories' || seg[0] === 'live-map' || seg[0] === 'speaking' || seg.includes('exercise') ? null : <Snow />;
}

function Root() {
  const { ready, session, role } = useAuth();

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  if (!ready) return null;
  // Only a student of an English-language center gets English; teachers and parents stay in Uzbek.
  if (role !== 'student') setLang('uz');

  const tree = (
    <ChildProvider>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: C.bg },
        }}
      >
        <Stack.Screen name="index" options={{ animation: 'none' }} />
        <Stack.Protected guard={!session}>
          <Stack.Screen name="login" options={{ animation: 'fade' }} />
        </Stack.Protected>

        <Stack.Protected guard={role === 'student'}>
          <Stack.Screen name="student" options={{ animation: 'fade' }} />
          <Stack.Screen name="ranking" />
          {/* The map is dragged from edge to edge: only its button goes back. */}
          <Stack.Screen name="live-map" options={{ gestureEnabled: false }} />
          <Stack.Screen name="speaking" options={{ gestureEnabled: false }} />
          <Stack.Screen name="rate" options={{ presentation: 'modal' }} />
          <Stack.Screen name="referral" />
        </Stack.Protected>

        <Stack.Protected guard={role === 'teacher'}>
          <Stack.Screen name="teacher" options={{ animation: 'fade' }} />
          <Stack.Screen name="group/[id]" />
          <Stack.Screen name="lesson/[id]" />
          <Stack.Screen name="checkin" />
          <Stack.Screen name="rating" />
        </Stack.Protected>

        <Stack.Protected guard={role === 'student' || role === 'teacher'}>
          <Stack.Screen name="support" />
          <Stack.Screen name="chats" />
          <Stack.Screen name="chat/[id]" />
          <Stack.Screen name="chat/info/[id]" />
        </Stack.Protected>

        <Stack.Protected guard={role === 'parent'}>
          <Stack.Screen name="parent" options={{ animation: 'fade' }} />
        </Stack.Protected>

        <Stack.Protected guard={!!session}>
          <Stack.Screen
            name="notifications"
            options={{ presentation: 'modal' }}
          />
          <Stack.Screen name="password" options={{ presentation: 'modal' }} />
          <Stack.Screen
            name="stories"
            options={{
              presentation: 'fullScreenModal',
              animation: 'fade',
              contentStyle: { backgroundColor: '#000' },
            }}
          />
          <Stack.Screen name="instagram" />
          <Stack.Screen name="news/index" />
          <Stack.Screen name="news/[id]" />
          <Stack.Screen name="learn/homework/index" />
          <Stack.Screen name="learn/homework/[id]" />
          <Stack.Screen name="learn/journal" />
          <Stack.Screen name="exams/[id]" />
        </Stack.Protected>

        <Stack.Protected guard={role === 'student' || role === 'parent'}>
          <Stack.Screen name="learn/index" />
          <Stack.Screen name="learn/unit/[id]" />
          <Stack.Screen
            name="learn/exercise/[id]"
            options={{
              presentation: 'fullScreenModal',
              animation: 'slide_from_bottom',
            }}
          />
          <Stack.Screen name="learn/market" />
          <Stack.Screen name="exams/index" />
        </Stack.Protected>

        <Stack.Protected guard={role === 'teacher'}>
          <Stack.Screen name="learn/reviews" />
        </Stack.Protected>

        <Stack.Protected guard={role === 'student' || role === 'parent'}>
          <Stack.Screen name="pay" />
          <Stack.Screen name="payments" />
        </Stack.Protected>
      </Stack>
      <ToastHost />
    </ChildProvider>
  );
  // Keyed by session so a new sign-in reads its own center's switch.
  return role === 'student' ? (
    <StudentLang key={session ? 'in' : 'out'}>{tree}</StudentLang>
  ) : (
    tree
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <KeyboardProvider>
        <SafeAreaProvider>
          <AuthProvider fallbackRole={VARIANT === 'all' ? 'student' : VARIANT}>
            <StatusBar style="dark" />
            <Root />
            <Weather />
            <NotifyHost />
            <LiveShareHost />
            <Entrance />
          </AuthProvider>
        </SafeAreaProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}
