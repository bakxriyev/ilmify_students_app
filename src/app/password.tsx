import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { TopBar } from '@/features/shared/TopBar';
import { Backdrop, Glass } from '@/ui/Glass';
import { Icon } from '@/ui/Icon';
import { Button, Empty, haptic } from '@/ui/kit';
import { C, R, S, T } from '@/ui/theme';
import { t as tr } from '@/lib/i18n';

export default function PasswordSheet() {
  const insets = useSafeAreaInsets();
  const { role, user, accent } = useAuth();
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const save = async () => {
    if (!role || !user) return;
    if (pw.trim().length < 6) return setError(tr('Parol kamida 6 ta belgidan iborat bo‘lsin'));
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
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: S.lg, paddingTop: (Platform.OS === 'ios' ? S.lg : insets.top + S.md), gap: S.lg, paddingBottom: insets.bottom + S.xxl }}>
          <TopBar title={tr('Parolni o‘zgartirish')} close />
          {role === 'student' ? (
            <Empty
              icon="lock"
              title={tr('Parolni administrator o‘zgartiradi')}
              text={tr('O‘quvchi parolini o‘quv markazi administratori yangilaydi. Unga murojaat qiling.')}
            />
          ) : (
            <Glass radius={R.xl} strong style={{ padding: S.xl, gap: S.lg }}>
              <Field label={tr('Yangi parol')} value={pw} onChange={(t) => { setPw(t); setError(null); }} />
              <Field label={tr('Yangi parolni takrorlang')} value={pw2} onChange={(t) => { setPw2(t); setError(null); }} onSubmit={save} />
              {error ? (
                <View style={styles.msg}>
                  <Icon name="error" size={16} color={C.absent} />
                  <Text style={[styles.msgText, { color: C.absent }]}>{error}</Text>
                </View>
              ) : null}
              {done ? (
                <View style={[styles.msg, { backgroundColor: C.presentSoft }]}>
                  <Icon name="checkCircle" size={16} color={C.present} />
                  <Text style={[styles.msgText, { color: C.present }]}>Parol yangilandi</Text>
                </View>
              ) : null}
              <Button label={tr('Saqlash')} onPress={save} loading={busy} disabled={done} />
            </Glass>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

function Field({ label, value, onChange, onSubmit }: { label: string; value: string; onChange: (t: string) => void; onSubmit?: () => void }) {
  const { accent } = useAuth();
  return (
    <View style={{ gap: S.sm }}>
      <Text style={[T.small, { color: C.ink2, fontWeight: '600' }]}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        textContentType="newPassword"
        onSubmitEditing={onSubmit}
        style={styles.input}
        selectionColor={accent.tint}
        accessibilityLabel={label}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  input: {
    height: 52,
    borderRadius: R.md,
    paddingHorizontal: S.lg,
    fontSize: 17,
    color: C.ink,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderWidth: 1,
    borderColor: C.line,
  },
  msg: { flexDirection: 'row', alignItems: 'center', gap: S.sm, backgroundColor: C.absentSoft, padding: S.md, borderRadius: R.sm },
  msgText: { fontSize: 14, fontWeight: '600', flex: 1 },
});
