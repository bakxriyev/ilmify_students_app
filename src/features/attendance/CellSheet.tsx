import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '@/lib/api';
import { dayLabel, weekday } from '@/lib/format';
import { Button, haptic, useAccent } from '@/ui/kit';
import { C, R, S, T } from '@/ui/theme';
import { Mark, type CellInfo, type CellState } from './Grid';
import { t } from '@/lib/i18n';

export interface CellSaved {
  lessonId: string;
  studentId: string;
  is_present: boolean;
  reason?: string;
}

/** Teacher marks one student for one lesson, straight from the table. */
export function CellSheet({ cell, onClose, onSaved }: { cell: CellInfo | null; onClose: () => void; onSaved: (s: CellSaved) => void }) {
  return (
    <Modal visible={!!cell} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      {cell ? <Sheet key={`${cell.person.id}-${cell.lesson.id}`} cell={cell} onClose={onClose} onSaved={onSaved} /> : null}
    </Modal>
  );
}

function Sheet({ cell, onClose, onSaved }: { cell: CellInfo; onClose: () => void; onSaved: (s: CellSaved) => void }) {
  const insets = useSafeAreaInsets();
  const accent = useAccent();
  const [choice, setChoice] = useState<CellState>(cell.state);
  const [reason, setReason] = useState(cell.reason ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (state: CellState, why?: string) => {
    setBusy(true);
    setError(null);
    const is_present = state === 'present';
    const text = !is_present && why?.trim() ? why.trim() : undefined;
    try {
      await api.markAttendance(Number(cell.lesson.id), [{ student_id: Number(cell.person.id), is_present, reason: text }]);
      haptic.success();
      onSaved({ lessonId: cell.lesson.id, studentId: String(cell.person.id), is_present, reason: text });
      onClose();
    } catch (e: any) {
      haptic.warn();
      setError(e?.message ?? t('Saqlab bo‘lmadi'));
      setBusy(false);
    }
  };

  const options: { state: CellState; label: string; bg: string; fg: string }[] = [
    { state: 'present', label: t('Keldi'), bg: C.presentSoft, fg: C.present },
    { state: 'absent', label: t('Kelmadi'), bg: C.absentSoft, fg: C.absent },
    { state: 'excused', label: t('Sababli'), bg: C.warnSoft, fg: C.warn },
  ];

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.fill}>
      <Pressable style={styles.scrim} onPress={onClose} accessibilityLabel={t('Yopish')} />
      <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, S.lg) + S.sm }]}>
        <View style={styles.grabber} />
        <Text style={T.title} numberOfLines={1}>
          {`${cell.person.first_name ?? ''} ${cell.person.last_name ?? ''}`.trim()}
        </Text>
        <Text style={[T.sub, { marginTop: 2 }]}>
          {weekday(cell.lesson.key)}, {dayLabel(cell.lesson.key)}
          {cell.lesson.start ? ` · ${cell.lesson.start.slice(0, 5)}` : ''}
        </Text>

        <View style={styles.options}>
          {options.map((o) => {
            const on = choice === o.state;
            return (
              <Pressable
                key={o.state}
                disabled={busy}
                onPress={() => {
                  haptic.tap();
                  setChoice(o.state);
                  if (o.state !== 'excused') save(o.state);
                }}
                style={({ pressed }) => [
                  styles.option,
                  { backgroundColor: o.bg, borderColor: on ? o.fg : 'transparent' },
                  pressed && { transform: [{ scale: 0.97 }] },
                ]}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={t(o.label)}>
                <Mark state={o.state} accent={accent.tint} size={36} />
                <Text style={[styles.optionText, { color: o.fg }]}>{t(o.label)}</Text>
              </Pressable>
            );
          })}
        </View>

        {choice === 'excused' ? (
          <View style={{ gap: S.md }}>
            <TextInput
              value={reason}
              onChangeText={setReason}
              placeholder={t('Sababi: kasal, safarda…')}
              placeholderTextColor={C.ink3}
              style={styles.input}
              selectionColor={accent.tint}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={() => reason.trim() && save('excused', reason)}
              accessibilityLabel="Kelmaganlik sababi"
            />
            <Button
              label={t('Saqlash')}
              loading={busy}
              disabled={!reason.trim()}
              onPress={() => save('excused', reason)}
            />
          </View>
        ) : null}

        {error ? <Text style={[T.small, { color: C.absent, textAlign: 'center' }]}>{error}</Text> : null}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: 'flex-end' },
  scrim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(10,14,34,0.38)' },
  sheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: S.xl,
    paddingTop: S.md,
    gap: S.lg,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: 'rgba(14,21,48,0.15)', marginBottom: S.xs },
  options: { flexDirection: 'row', gap: S.md },
  option: { flex: 1, alignItems: 'center', gap: S.sm, paddingVertical: S.lg, borderRadius: R.md, borderWidth: 2 },
  optionText: { fontSize: 15, fontWeight: '700' },
  input: {
    height: 52,
    borderRadius: R.md,
    paddingHorizontal: S.lg,
    fontSize: 16,
    color: C.ink,
    backgroundColor: C.bg,
  },
});
