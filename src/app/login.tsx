import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef, useState } from 'react';
import { Dimensions, Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AuthField } from '@/features/shared/AuthField';
import { useAuth } from '@/lib/auth';
import { ROLES, ROLE_LABEL, VARIANT, type Role } from '@/lib/config';
import { t as tr } from '@/lib/i18n';
import { warmSounds } from '@/lib/sound';
import { Icon } from '@/ui/Icon';
import { AccentScope, Button, haptic, Segmented } from '@/ui/kit';
import { ACCENT, C, R, S, T } from '@/ui/theme';

const TAGLINE: Record<Role, string> = {
  student: 'Darslar, davomat va to‘lovlaring bir joyda',
  teacher: 'Guruhlar, davomat va oylik bir joyda',
  parent: 'Farzandingizning o‘qishi doim ko‘z oldingizda',
};

// A short phone has no room for the tall emblem. The screen's height, not the window's: it must not
// change when the keyboard opens.
const SHORT = Dimensions.get('screen').height < 720;

const EASE = Easing.bezier(0.23, 1, 0.32, 1);

/** "901234567" → "90 123 45 67" */
function groupDigits(d: string) {
  return [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean).join(' ');
}

/**
 * Sign-in. The keyboard must stay open while someone types, so this screen has no scroll view
 * (a scroll view takes the touch and blurs the field), nothing around the inputs is laid out again
 * when the keyboard moves (the sheet only slides, by transform), and only a tap on the coloured
 * brand area closes the keyboard.
 */
export default function Login() {
  const insets = useSafeAreaInsets();
  const { signIn } = useAuth();
  const [role, setRole] = useState<Role>(VARIANT === 'all' ? 'student' : VARIANT);
  const [digits, setDigits] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ msg: string; field: 'phone' | 'pw' | null } | null>(null);
  const phoneRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const pwRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const accent = ACCENT[role];
  const calm = useReducedMotion();

  const kb = useReanimatedKeyboardAnimation();
  const sheetY = useSharedValue(0);
  const phoneY = useSharedValue(0);
  const intro = useSharedValue(calm ? 1 : 0);
  const shake = useSharedValue(0);
  const bottomPad = insets.bottom + S.xl;

  useEffect(() => {
    intro.set(withDelay(80, withTiming(1, { duration: 620, easing: EASE })));
    warmSounds('intro');
  }, [intro]);

  // The sheet rises just enough to put the button above the keyboard; on a short phone it stops
  // while the phone field is still in view.
  const sheetStyle = useAnimatedStyle(() => {
    const need = Math.max(0, -kb.height.value - bottomPad + S.md);
    const room = Math.max(0, sheetY.value + phoneY.value - insets.top - S.sm);
    return {
      opacity: interpolate(intro.value, [0, 0.5], [0, 1], 'clamp'),
      transform: [{ translateY: (1 - intro.value) * 56 - Math.min(need, room) }, { translateX: shake.value }],
    };
  });
  const brandStyle = useAnimatedStyle(() => ({
    opacity: intro.value * interpolate(kb.progress.value, [0, 0.7], [1, 0], 'clamp'),
    transform: [
      { translateY: (1 - intro.value) * 24 - kb.progress.value * 70 },
      { scale: interpolate(kb.progress.value, [0, 1], [1, 0.86], 'clamp') },
    ],
  }));

  const fail = (msg: string, field: 'phone' | 'pw' | null = null) => {
    setError({ msg, field });
    haptic.warn();
    if (calm) return;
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
    if (digits.length < 9) return fail('Telefon raqamni to‘liq kiriting', 'phone');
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
      <View style={{ flex: 1, backgroundColor: accent.deep, overflow: 'hidden' }}>
        <RoleSky role={role} />

        <Pressable onPress={Keyboard.dismiss} accessible={false} style={[styles.top, { paddingTop: insets.top + (SHORT ? S.sm : S.lg) }]}>
          <Animated.View style={[styles.brand, SHORT && styles.brandShort, brandStyle]}>
            <View style={[styles.mark, SHORT && styles.markShort]}>
              <Image source={require('@/assets/brand/splash-emblem.png')} style={SHORT ? { width: 27, height: 31 } : { width: 50, height: 58 }} contentFit="contain" />
            </View>
            <Text style={[styles.word, SHORT && styles.wordShort]} maxFontSizeMultiplier={1.1}>Ilmify</Text>
            {VARIANT !== 'all' ? (
              <View style={styles.rolePill}>
                <Text style={styles.rolePillText}>{ROLE_LABEL[role]}</Text>
              </View>
            ) : null}
            {SHORT ? null : <Text style={styles.tagline} maxFontSizeMultiplier={1.15}>{TAGLINE[role]}</Text>}
          </Animated.View>
        </Pressable>

        <Animated.View onLayout={(e) => sheetY.set(e.nativeEvent.layout.y)} style={[styles.sheet, SHORT && styles.sheetShort, { paddingBottom: bottomPad }, sheetStyle]}>
          {/* White below the sheet's edge, so nothing shows through while the keyboard moves. */}
          <View pointerEvents="none" style={styles.tail} />
          <View style={{ gap: 4 }}>
            <Text style={T.title} maxFontSizeMultiplier={1.2}>{tr('Xush kelibsiz')}</Text>
            <Text style={T.sub} maxFontSizeMultiplier={1.2}>{tr('Hisobingizga kiring')}</Text>
          </View>

          {ROLES.length > 1 ? (
            <Segmented
              value={role}
              onChange={(r) => {
                setRole(r);
                setError(null);
              }}
              items={ROLES.map((r) => ({ key: r, label: ROLE_LABEL[r] }))}
            />
          ) : null}

          <View onLayout={(e) => phoneY.set(e.nativeEvent.layout.y)}>
            <AuthField
              ref={phoneRef}
              label={tr('Telefon raqam')}
              prefix="+998"
              value={groupDigits(digits)}
              onChangeText={(t) => {
                setDigits(t.replace(/\D/g, '').replace(/^998(?=\d{9})/, '').slice(0, 9));
                setError(null);
              }}
              placeholder="90 123 45 67"
              keyboardType="phone-pad"
              textContentType="telephoneNumber"
              autoComplete="tel"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => pwRef.current?.focus()}
              invalid={error?.field === 'phone'}
              valid={digits.length === 9}
            />
          </View>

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
            submitBehavior="submit"
            onSubmitEditing={submit}
            invalid={error?.field === 'pw'}
          />

          {/* One slot of a fixed height for the hint and the error, so the fields never jump. */}
          <View style={styles.note} accessibilityLiveRegion="polite">
            {error ? (
              <>
                <Icon name="error" size={17} color={C.absent} />
                <Text style={styles.errorText} numberOfLines={2} maxFontSizeMultiplier={1.15} accessibilityRole="alert">{tr(error.msg)}</Text>
              </>
            ) : (
              <Text style={styles.hint} numberOfLines={2} maxFontSizeMultiplier={1.15}>
                Login va parolni o‘quv markazingiz beradi.{'\n'}Parolni unutsangiz, administratorga murojaat qiling.
              </Text>
            )}
          </View>

          <Button label={tr('Kirish')} onPress={submit} loading={busy} />
        </Animated.View>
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
      <View style={[styles.orb, { width: 320, height: 320, top: -110, right: -120, opacity: 0.16 }]} />
      <View style={[styles.orb, { width: 190, height: 190, top: 210, left: -90, opacity: 0.1 }]} />
      <View style={[styles.orb, { width: 90, height: 90, top: 120, right: 46, opacity: 0.12 }]} />
    </View>
  );
}

function SkyLayer({ role, on }: { role: Role; on: boolean }) {
  const a = ACCENT[role];
  const style = useAnimatedStyle(() => ({ opacity: withTiming(on ? 1 : 0, { duration: 420 }) }), [on]);
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]}>
      <LinearGradient colors={[a.deep, a.tint, a.glow]} locations={[0, 0.55, 1]} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={StyleSheet.absoluteFill} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  top: { flex: 1, minHeight: 0, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  brand: { alignItems: 'center', gap: S.sm, paddingHorizontal: S.xl },
  mark: {
    width: 96,
    height: 96,
    marginBottom: S.sm,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.38)',
    boxShadow: '0 20px 44px -16px rgba(5,10,40,0.55)',
  } as object,
  brandShort: { flexDirection: 'row', gap: S.md },
  markShort: { width: 54, height: 54, marginBottom: 0, borderRadius: 17 },
  wordShort: { fontSize: 32, lineHeight: 38, letterSpacing: -1 },
  sheetShort: { paddingTop: S.xl, gap: S.md },
  word: { fontSize: 42, lineHeight: 48, fontWeight: '800', letterSpacing: -1.4, color: '#fff' },
  rolePill: { paddingHorizontal: S.md, paddingVertical: 4, borderRadius: R.pill, backgroundColor: 'rgba(255,255,255,0.2)' },
  rolePillText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  tagline: { fontSize: 16, lineHeight: 22, color: 'rgba(255,255,255,0.86)', textAlign: 'center', maxWidth: 300 },
  orb: { position: 'absolute', borderRadius: 999, backgroundColor: '#fff' },
  sheet: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    backgroundColor: '#fff',
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
    paddingHorizontal: S.xl,
    paddingTop: S.xxl,
    gap: S.lg,
    boxShadow: '0 -18px 50px -20px rgba(5,10,40,0.45)',
  } as object,
  tail: { position: 'absolute', left: 0, right: 0, top: '99%', height: 700, backgroundColor: '#fff' },
  note: { height: 38, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: S.sm },
  hint: { ...T.small, textAlign: 'center' },
  errorText: { flexShrink: 1, color: C.absent, fontSize: 14, lineHeight: 18, fontWeight: '600' },
});
