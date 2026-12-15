import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useRef, useState } from 'react';
import {
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  KeyboardAwareScrollView,
  useReanimatedKeyboardAnimation,
} from 'react-native-keyboard-controller';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeOut,
  interpolate,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/lib/auth';
import { ROLES, ROLE_LABEL, VARIANT, type Role } from '@/lib/config';
import { AuthField } from '@/features/shared/AuthField';
import { Icon } from '@/ui/Icon';
import { AccentScope, Button, haptic, Segmented } from '@/ui/kit';
import { ACCENT, C, R, S, T } from '@/ui/theme';
import { t as tr } from '@/lib/i18n';

const TAGLINE: Record<Role, string> = {
  student: 'Darslar, davomat va to‘lovlaring bir joyda',
  teacher: 'Guruhlar, davomat va oylik bir joyda',
  parent: 'Farzandingizning o‘qishi doim ko‘z oldingizda',
};

const EASE = Easing.bezier(0.23, 1, 0.32, 1);
const layout = LinearTransition.duration(220).easing(EASE);

/** "901234567" → "90 123 45 67" */
function groupDigits(d: string) {
  return [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)]
    .filter(Boolean)
    .join(' ');
}

export default function Login() {
  const insets = useSafeAreaInsets();
  const { signIn } = useAuth();
  const [role, setRole] = useState<Role>(
    VARIANT === 'all' ? 'student' : VARIANT,
  );
  const [digits, setDigits] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{
    msg: string;
    field: 'phone' | 'pw' | null;
  } | null>(null);
  const pwRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const accent = ACCENT[role];

  // The keyboard's own movement, frame by frame: the brand folds away as the keyboard rises.
  const kb = useReanimatedKeyboardAnimation();
  const brandStyle = useAnimatedStyle(() => ({
    minHeight: interpolate(kb.progress.value, [0, 1], [250, 96], 'clamp'),
    paddingTop:
      insets.top + interpolate(kb.progress.value, [0, 1], [40, 8], 'clamp'),
    paddingBottom: interpolate(
      kb.progress.value,
      [0, 1],
      [S.x3, S.lg],
      'clamp',
    ),
  }));
  const markStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: interpolate(kb.progress.value, [0, 1], [1, 0.66], 'clamp') },
    ],
    marginBottom: interpolate(kb.progress.value, [0, 1], [S.sm, -18], 'clamp'),
  }));
  const fadeAway = useAnimatedStyle(() => ({
    opacity: interpolate(kb.progress.value, [0, 0.45], [1, 0], 'clamp'),
    transform: [
      { translateY: interpolate(kb.progress.value, [0, 1], [0, -8], 'clamp') },
    ],
  }));
  const collapse = useAnimatedStyle(() => ({
    height: interpolate(kb.progress.value, [0, 1], [22, 0], 'clamp'),
    opacity: interpolate(kb.progress.value, [0, 0.45], [1, 0], 'clamp'),
  }));

  const shake = useSharedValue(0);
  const shakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shake.value }],
  }));

  const fail = (msg: string, field: 'phone' | 'pw' | null = null) => {
    setError({ msg, field });
    haptic.warn();
    shake.set(
      withSequence(
        withTiming(-8, { duration: 50 }),
        withTiming(8, { duration: 70 }),
        withTiming(-5, { duration: 60 }),
        withTiming(0, { duration: 60 }),
      ),
    );
  };

  const submit = async () => {
    if (busy) return;
    if (digits.length < 9)
      return fail('Telefon raqamni to‘liq kiriting', 'phone');
    if (!password) return fail('Parolni kiriting', 'pw');
    Keyboard.dismiss();
    setBusy(true);
    setError(null);
    try {
      await signIn(role, `+998${digits}`, password.trim());
      haptic.success();
    } catch (e: any) {
      fail(e?.message ?? 'Kirib bo‘lmadi');
      setBusy(false);
    }
  };

  return (
    <AccentScope accent={accent}>
      <View style={{ flex: 1, backgroundColor: accent.deep }}>
        <RoleSky role={role} />
        {/* White under the sheet, so the keyboard never shows the sky through its blur. */}
        <View pointerEvents="none" style={styles.under} />
        <KeyboardAwareScrollView
          mode="layout"
          bottomOffset={S.xl}
          extraKeyboardSpace={-insets.bottom}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          showsVerticalScrollIndicator={false}
          bounces={false}
          contentContainerStyle={{ flexGrow: 1 }}
        >
          <Pressable
            onPress={Keyboard.dismiss}
            accessible={false}
            style={{ flex: 1 }}
          >
            <Animated.View
              entering={FadeInDown.duration(520).easing(EASE)}
              style={[styles.brand, brandStyle]}
            >
              <Animated.View style={[styles.mark, markStyle]}>
                <Image
                  source={require('@/assets/brand/splash-emblem.png')}
                  style={{ width: 50, height: 58 }}
                  contentFit="contain"
                />
              </Animated.View>
              <Text style={styles.word}>Ilmify</Text>
              {VARIANT !== 'all' ? (
                <Animated.View style={[styles.rolePill, fadeAway]}>
                  <Text style={styles.rolePillText}>{ROLE_LABEL[role]}</Text>
                </Animated.View>
              ) : null}
              <Animated.View style={[{ overflow: 'hidden' }, collapse]}>
                <Animated.Text style={[styles.tagline, fadeAway]}>
                  {TAGLINE[role]}
                </Animated.Text>
              </Animated.View>
            </Animated.View>
          </Pressable>

          <Animated.View
            entering={FadeInDown.delay(90).duration(560).easing(EASE)}
            style={styles.sheetWrap}
          >
            <Animated.View
              style={[
                styles.sheet,
                { paddingBottom: insets.bottom + S.xl },
                shakeStyle,
              ]}
            >
              <View style={{ gap: 4 }}>
                <Text style={T.title}>{tr('Xush kelibsiz')}</Text>
                <Text style={T.sub}>{tr('Hisobingizga kiring')}</Text>
              </View>

              {ROLES.length > 1 ? (
                <Segmented
                  value={role}
                  onChange={(r) => {
                    haptic.tap();
                    setRole(r);
                    setError(null);
                  }}
                  items={ROLES.map((r) => ({ key: r, label: ROLE_LABEL[r] }))}
                />
              ) : null}

              <Animated.View layout={layout}>
                <AuthField
                  label={tr('Telefon raqam')}
                  prefix="+998"
                  value={groupDigits(digits)}
                  onChangeText={(t) => {
                    const d = t
                      .replace(/\D/g, '')
                      .replace(/^998(?=\d{9})/, '')
                      .slice(0, 9);
                    setDigits(d);
                    setError(null);
                    // A full number moves on to the password by itself.
                    if (d.length === 9 && digits.length < 9 && !password) {
                      haptic.tap();
                      pwRef.current?.focus();
                    }
                  }}
                  placeholder="90 123 45 67"
                  keyboardType="phone-pad"
                  textContentType="telephoneNumber"
                  autoComplete="tel"
                  returnKeyType="next"
                  onSubmitEditing={() => pwRef.current?.focus()}
                  invalid={error?.field === 'phone'}
                  valid={digits.length === 9}
                />
              </Animated.View>

              <Animated.View layout={layout}>
                <AuthField
                  ref={pwRef}
                  label={tr('Parol')}
                  icon="lock"
                  secret
                  value={password}
                  onChangeText={(t) => {
                    setPassword(t);
                    setError(null);
                  }}
                  placeholder={tr('Parolingiz')}
                  textContentType="password"
                  autoComplete="password"
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="go"
                  onSubmitEditing={submit}
                  invalid={error?.field === 'pw'}
                />
              </Animated.View>

              {error ? (
                <Animated.View
                  entering={FadeIn.duration(180)}
                  exiting={FadeOut.duration(120)}
                  layout={layout}
                  style={styles.error}
                  accessibilityLiveRegion="polite"
                  accessibilityRole="alert"
                >
                  <Icon name="error" size={16} color={C.absent} />
                  <Text style={styles.errorText}>{tr(error.msg)}</Text>
                </Animated.View>
              ) : null}

              <Animated.View
                layout={layout}
                style={{ gap: S.lg, marginTop: S.xs }}
              >
                <Button label={tr('Kirish')} onPress={submit} loading={busy} />
                <Text style={[T.small, { textAlign: 'center' }]}>
                  Login va parolni o‘quv markazingiz beradi.{'\n'}Parolni
                  unutsangiz, administratorga murojaat qiling.
                </Text>
              </Animated.View>
            </Animated.View>
          </Animated.View>
        </KeyboardAwareScrollView>
      </View>
    </AccentScope>
  );
}

/** The role's colour field; switching roles cross-fades it instead of snapping. */
function RoleSky({ role }: { role: Role }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {(ROLES.length > 1 ? ROLES : [role]).map((r) => (
        <SkyLayer key={r} role={r} on={r === role} />
      ))}
      <View
        style={[
          styles.orb,
          { width: 320, height: 320, top: -110, right: -120, opacity: 0.16 },
        ]}
      />
      <View
        style={[
          styles.orb,
          { width: 190, height: 190, top: 210, left: -90, opacity: 0.1 },
        ]}
      />
      <View
        style={[
          styles.orb,
          { width: 90, height: 90, top: 120, right: 46, opacity: 0.12 },
        ]}
      />
    </View>
  );
}

function SkyLayer({ role, on }: { role: Role; on: boolean }) {
  const a = ACCENT[role];
  const style = useAnimatedStyle(
    () => ({ opacity: withTiming(on ? 1 : 0, { duration: 420 }) }),
    [on],
  );
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]}>
      <LinearGradient
        colors={[a.deep, a.tint, a.glow]}
        locations={[0, 0.55, 1]}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  under: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '45%',
    backgroundColor: '#fff',
  },
  brand: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: S.sm,
    paddingHorizontal: S.xl,
  },
  mark: {
    width: 96,
    height: 96,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.38)',
    boxShadow: '0 20px 44px -16px rgba(5,10,40,0.55)',
  } as object,
  word: {
    fontSize: 42,
    lineHeight: 48,
    fontWeight: '800',
    letterSpacing: -1.4,
    color: '#fff',
  },
  rolePill: {
    paddingHorizontal: S.md,
    paddingVertical: 4,
    borderRadius: R.pill,
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  rolePillText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  tagline: {
    fontSize: 16,
    lineHeight: 22,
    color: 'rgba(255,255,255,0.86)',
    textAlign: 'center',
    maxWidth: 300,
  },
  orb: { position: 'absolute', borderRadius: 999, backgroundColor: '#fff' },
  sheetWrap: { width: '100%', maxWidth: 520, alignSelf: 'center' },
  sheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
    paddingHorizontal: S.xl,
    paddingTop: S.xxl,
    gap: S.lg,
    boxShadow: '0 -18px 50px -20px rgba(5,10,40,0.45)',
  } as object,
  error: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: S.sm,
    backgroundColor: C.absentSoft,
    padding: S.md,
    borderRadius: R.sm,
  },
  errorText: { color: C.absent, fontSize: 14, fontWeight: '600', flex: 1 },
});
