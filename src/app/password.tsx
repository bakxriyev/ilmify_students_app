import { router } from 'expo-router';
import React, { useRef, useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { TopBar } from '@/features/shared/TopBar';
import { Backdrop, Glass } from '@/ui/Glass';
import { Icon } from '@/ui/Icon';
import { AuthField } from '@/features/shared/AuthField';
import { Button, Empty, haptic } from '@/ui/kit';
import { C, R, S } from '@/ui/theme';
import { t as tr } from '@/lib/i18n';

export default function PasswordSheet() {
  const insets = useSafeAreaInsets();
  const { role, user, accent } = useAuth();
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const pw2Ref = useRef<React.ComponentRef<typeof TextInput>>(null);

  const save = async () => {
    if (!role || !user) return;
    if (pw.trim().length < 6)
      return setError(tr('Parol kamida 6 ta belgidan iborat bo‘lsin'));
    if (pw !== pw2) return setError(tr('Parollar bir xil emas'));
    setBusy(true);
    setError(null);
    try {
      await api.changePassword(role, user.id, pw.trim());
      haptic.success();
      setDone(true);
      setTimeout(() => router.back(), 900);
    } catch (e: any) {
      haptic.warn();
      setError(e?.message ?? tr('Saqlab bo‘lmadi'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Backdrop accent={accent.tint} glow={accent.glow} />
      <KeyboardAwareScrollView
        bottomOffset={S.xl}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        contentContainerStyle={{
          padding: S.lg,
          paddingTop: Platform.OS === 'ios' ? S.lg : insets.top + S.md,
          gap: S.lg,
          paddingBottom: insets.bottom + S.xxl,
        }}
      >
        <TopBar title={tr('Parolni o‘zgartirish')} close />
        {role === 'student' ? (
          <Empty
            icon="lock"
            title={tr('Parolni administrator o‘zgartiradi')}
            text={tr(
              'O‘quvchi parolini o‘quv markazi administratori yangilaydi. Unga murojaat qiling.',
            )}
          />
        ) : (
          <Glass radius={R.xl} strong style={{ padding: S.xl, gap: S.lg }}>
            <AuthField
              label={tr('Yangi parol')}
              icon="lock"
              secret
              value={pw}
              onChangeText={(t) => {
                setPw(t);
                setError(null);
              }}
              autoCapitalize="none"
              autoCorrect={false}
              textContentType="newPassword"
              returnKeyType="next"
              onSubmitEditing={() => pw2Ref.current?.focus()}
              valid={pw.trim().length >= 6}
            />
            <AuthField
              ref={pw2Ref}
              label={tr('Yangi parolni takrorlang')}
              icon="lock"
              secret
              value={pw2}
              onChangeText={(t) => {
                setPw2(t);
                setError(null);
              }}
              autoCapitalize="none"
              autoCorrect={false}
              textContentType="newPassword"
              returnKeyType="done"
              onSubmitEditing={save}
              invalid={!!error && pw2 !== pw}
              valid={pw2.length >= 6 && pw2 === pw}
            />
            {error ? (
              <Animated.View
                entering={FadeIn.duration(180)}
                exiting={FadeOut.duration(120)}
                style={styles.msg}
              >
                <Icon name="error" size={16} color={C.absent} />
                <Text style={[styles.msgText, { color: C.absent }]}>
                  {error}
                </Text>
              </Animated.View>
            ) : null}
            {done ? (
              <View style={[styles.msg, { backgroundColor: C.presentSoft }]}>
                <Icon name="checkCircle" size={16} color={C.present} />
                <Text style={[styles.msgText, { color: C.present }]}>
                  Parol yangilandi
                </Text>
              </View>
            ) : null}
            <Button
              label={tr('Saqlash')}
              onPress={save}
              loading={busy}
              disabled={done}
            />
          </Glass>
        )}
      </KeyboardAwareScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  msg: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: S.sm,
    backgroundColor: C.absentSoft,
    padding: S.md,
    borderRadius: R.sm,
  },
  msgText: { fontSize: 14, fontWeight: '600', flex: 1 },
});
