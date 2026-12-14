import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/lib/auth';
import { ROLES, ROLE_LABEL, VARIANT, type Role } from '@/lib/config';
import { Icon } from '@/ui/Icon';
import { AccentScope, Button, haptic, Segmented } from '@/ui/kit';
import { ACCENT, C, R, S, T } from '@/ui/theme';
import { t as tr } from '@/lib/i18n';

const TAGLINE: Record<Role, string> = {
  student: 'Darslar, davomat va to‘lovlaring bir joyda',
  teacher: 'Guruhlar, davomat va oylik bir joyda',
  parent: 'Farzandingizning o‘qishi doim ko‘z oldingizda',
};

/** "901234567" → "90 123 45 67" */
function groupDigits(d: string) {
  return [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean).join(' ');
}

export default function Login() {
  const insets = useSafeAreaInsets();
  const { signIn } = useAuth();
  const [role, setRole] = useState<Role>(VARIANT === 'all' ? 'student' : VARIANT);
  const [digits, setDigits] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [focus, setFocus] = useState<'phone' | 'pw' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pwRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const accent = ACCENT[role];

  const shake = useSharedValue(0);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));

  const fail = (msg: string) => {
    setError(msg);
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
    if (digits.length < 7) return fail('Telefon raqamni to‘liq kiriting');
    if (!password) return fail('Parolni kiriting');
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
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }} bounces={false}>
            <Animated.View
              entering={FadeInDown.duration(560).springify().damping(18)}
              style={[styles.brand, { paddingTop: insets.top + 40 }]}>
              <View style={styles.mark}>
                <Image source={require('@/assets/brand/splash-emblem.png')} style={{ width: 50, height: 58 }} contentFit="contain" />
              </View>
              <Text style={styles.word}>Ilmify</Text>
              {VARIANT !== 'all' ? (
                <View style={styles.rolePill}>
                  <Text style={styles.rolePillText}>{ROLE_LABEL[role]}</Text>
                </View>
              ) : null}
              <Text style={styles.tagline}>{TAGLINE[role]}</Text>
            </Animated.View>

            <Animated.View entering={FadeInDown.delay(120).duration(620).springify().damping(20)} style={styles.sheetWrap}>
              <Animated.View style={[styles.sheet, { paddingBottom: insets.bottom + S.xl }, shakeStyle]}>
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

                <View style={{ gap: S.sm }}>
                  <Text style={styles.label} nativeID="phoneLabel">
                    Telefon raqam
                  </Text>
                  <View style={[styles.field, focus === 'phone' && { borderColor: accent.tint, backgroundColor: '#fff' }, error && digits.length < 7 && styles.fieldBad]}>
                    <Text style={styles.prefix}>+998</Text>
                    <View style={styles.sep} />
                    <TextInput
                      value={groupDigits(digits)}
                      onChangeText={(t) => {
                        setDigits(t.replace(/\D/g, '').replace(/^998(?=\d{9})/, '').slice(0, 9));
                        setError(null);
                      }}
                      onFocus={() => setFocus('phone')}
                      onBlur={() => setFocus(null)}
                      placeholder="90 123 45 67"
                      placeholderTextColor={C.ink3}
                      keyboardType="phone-pad"
                      textContentType="telephoneNumber"
                      autoComplete="tel"
                      returnKeyType="next"
                      onSubmitEditing={() => pwRef.current?.focus()}
                      style={styles.input}
                      accessibilityLabelledBy="phoneLabel"
                      accessibilityLabel={tr('Telefon raqam')}
                      selectionColor={accent.tint}
                    />
                  </View>
                </View>

                <View style={{ gap: S.sm }}>
                  <Text style={styles.label}>{tr('Parol')}</Text>
                  <View style={[styles.field, focus === 'pw' && { borderColor: accent.tint, backgroundColor: '#fff' }]}>
                    <Icon name="lock" size={17} color={focus === 'pw' ? accent.tint : C.ink3} />
                    <TextInput
                      ref={pwRef}
                      value={password}
                      onChangeText={(t) => {
                        setPassword(t);
                        setError(null);
                      }}
                      onFocus={() => setFocus('pw')}
                      onBlur={() => setFocus(null)}
                      placeholder={tr('Parolingiz')}
                      placeholderTextColor={C.ink3}
                      secureTextEntry={!show}
                      textContentType="password"
                      autoComplete="password"
                      autoCapitalize="none"
                      autoCorrect={false}
                      returnKeyType="go"
                      onSubmitEditing={submit}
                      style={styles.input}
                      accessibilityLabel={tr('Parol')}
                      selectionColor={accent.tint}
                    />
                    <Pressable
                      onPress={() => setShow((v) => !v)}
                      hitSlop={12}
                      accessibilityRole="button"
                      accessibilityLabel={show ? 'Parolni yashirish' : 'Parolni ko‘rsatish'}
                      style={styles.eye}>
                      <Icon name={show ? 'eyeOff' : 'eye'} size={19} color={C.ink3} />
                    </Pressable>
                  </View>
                </View>

                {error ? (
                  <View style={styles.error} accessibilityLiveRegion="polite">
                    <Icon name="error" size={16} color={C.absent} />
                    <Text style={styles.errorText}>{error}</Text>
                  </View>
                ) : null}

                <Button label={tr('Kirish')} onPress={submit} loading={busy} style={{ marginTop: S.xs }} />

                <Text style={[T.small, { textAlign: 'center' }]}>
                  Login va parolni o‘quv markazingiz beradi.{'\n'}Parolni unutsangiz, administratorga murojaat qiling.
                </Text>
              </Animated.View>
            </Animated.View>
          </ScrollView>
        </KeyboardAvoidingView>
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
  brand: { flex: 1, minHeight: 250, alignItems: 'center', justifyContent: 'center', gap: S.sm, paddingHorizontal: S.xl, paddingBottom: S.x3 },
  mark: {
    width: 96,
    height: 96,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: S.sm,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.38)',
    boxShadow: '0 20px 44px -16px rgba(5,10,40,0.55)',
  } as object,
  word: { fontSize: 42, lineHeight: 48, fontWeight: '800', letterSpacing: -1.4, color: '#fff' },
  rolePill: { paddingHorizontal: S.md, paddingVertical: 4, borderRadius: R.pill, backgroundColor: 'rgba(255,255,255,0.2)' },
  rolePillText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  tagline: { fontSize: 16, lineHeight: 22, color: 'rgba(255,255,255,0.86)', textAlign: 'center', maxWidth: 300 },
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
  label: { fontSize: 14, fontWeight: '600', color: C.ink2 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: S.sm,
    height: 56,
    borderRadius: R.md,
    paddingLeft: S.lg,
    paddingRight: S.sm,
    backgroundColor: C.bg,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  fieldBad: { borderColor: C.absent },
  sep: { width: 1, height: 22, backgroundColor: 'rgba(14,21,48,0.12)' },
  prefix: { fontSize: 17, fontWeight: '700', color: C.ink, fontVariant: ['tabular-nums'] },
  input: { flex: 1, height: '100%', fontSize: 17, color: C.ink, fontVariant: ['tabular-nums'], outlineStyle: 'none' } as object,
  eye: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  error: { flexDirection: 'row', alignItems: 'center', gap: S.sm, backgroundColor: C.absentSoft, padding: S.md, borderRadius: R.sm },
  errorText: { color: C.absent, fontSize: 14, fontWeight: '600', flex: 1 },
});
