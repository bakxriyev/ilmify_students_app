import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { lms, mediaUrl, type Review } from '@/lib/lms';
import { useLoad } from '@/lib/use-load';
import { AudioBar } from '@/features/learn/Player';
import { Card, Chips, notify, Sheet, useTeacherGroups } from '@/features/learn/shared';
import { Avatar, Button, Empty, ErrorBox, haptic, Loading, Pill, Row, Screen } from '@/ui/kit';
import { C, R, S, T } from '@/ui/theme';
import { t } from '@/lib/i18n';

/** Writing and speaking answers waiting for the teacher's score. */
export default function Reviews() {
  const groups = useTeacherGroups();
  const [group, setGroup] = useState<number>(0);
  const q = useLoad(() => lms.reviews(group || undefined), [group]);
  const [open, setOpen] = useState<Review | null>(null);
  const [done, setDone] = useState<string[]>([]);
  const key = (r: Review) => `${r.student.id}:${r.task.id}`;
  const list = (q.data || []).filter((r) => !done.includes(key(r)));
  return (
    <Screen back title={t('Tekshirish')} subtitle={t('Writing va speaking')} refreshing={q.refreshing} onRefresh={q.refresh}>
      {groups && groups.length > 1 ? <Chips value={group} items={[{ key: 0, label: t('Hammasi') }, ...groups.map((g) => ({ key: g.id, label: g.name }))]} onChange={setGroup} /> : null}
      {q.loading ? (
        <Loading />
      ) : q.error && !q.data ? (
        <ErrorBox message={q.error} onRetry={q.reload} />
      ) : !list.length ? (
        <Empty icon="checkAll" title={t('Hammasi tekshirilgan')} text={t('O‘quvchilar writing yoki speaking yuborganda shu yerda chiqadi.')} />
      ) : (
        <Card pad={S.sm}>
          {list.map((r, i) => (
            <Row
              key={key(r)}
              last={i === list.length - 1}
              onPress={() => setOpen(r)}
              left={<Avatar uri={mediaUrl(r.student.photo)} person={r.student} size={38} />}
              title={`${r.student.first_name} ${r.student.last_name}`}
              subtitle={`Unit ${r.unit.code} · ${r.exercise_title}`}
              right={<Pill tone={r.task.type === 'writing' ? 'accent' : 'absent'} label={r.task.type === 'writing' ? 'Writing' : 'Speaking'} />}
            />
          ))}
        </Card>
      )}
      {open ? (
        <Grade
          r={open}
          onClose={() => setOpen(null)}
          onDone={() => {
            setDone((d) => [...d, key(open)]);
            setOpen(null);
          }}
        />
      ) : null}
    </Screen>
  );
}

function Grade({ r, onClose, onDone }: { r: Review; onClose: () => void; onDone: () => void }) {
  const [score, setScore] = useState(70);
  const [fb, setFb] = useState('');
  const [busy, setBusy] = useState(false);
  const audio = mediaUrl(r.answer.audio);
  return (
    <Sheet open title={`${r.student.first_name} ${r.student.last_name}`} onClose={onClose}>
      <Text style={T.small}>Unit {r.unit.code} · {r.task.title || r.exercise_title}</Text>
      <Text style={[T.body, styles.box]}>{r.task.prompt}</Text>
      {r.answer.text ? (
        <>
          <Text style={T.small}>{r.answer.words} so‘z{r.task.min_words ? ` · kamida ${r.task.min_words}` : ''}</Text>
          <Text style={[T.body, { lineHeight: 24 }]}>{r.answer.text}</Text>
        </>
      ) : null}
      {audio ? <AudioBar uri={audio} label={t('O‘quvchi javobi')} /> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.md }}>
        <Text style={[T.small, { flex: 1 }]}>{t('Ball')}</Text>
        <Pressable onPress={() => setScore((s) => Math.max(0, s - 5))} hitSlop={8} accessibilityLabel={t('5 kamaytirish')} style={styles.step}><Text style={styles.stepText}>−</Text></Pressable>
        <Text style={[T.num, { fontSize: 28, minWidth: 74, textAlign: 'center' }]}>{score}%</Text>
        <Pressable onPress={() => setScore((s) => Math.min(100, s + 5))} hitSlop={8} accessibilityLabel={t('5 oshirish')} style={styles.step}><Text style={styles.stepText}>+</Text></Pressable>
      </View>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {[100, 90, 80, 70, 60, 50].map((g) => (
          <Pressable key={g} onPress={() => { haptic.tap(); setScore(g); }} accessibilityRole="radio" accessibilityState={{ checked: score === g }} style={[styles.chip, score === g && { backgroundColor: C.ink, borderColor: C.ink }]}>
            <Text style={[T.num, { fontSize: 15, color: score === g ? '#fff' : C.ink }]}>{g}</Text>
          </Pressable>
        ))}
      </View>
      <TextInput value={fb} onChangeText={setFb} placeholder={t('Izoh: grammatika, lug‘at, tuzilish…')} placeholderTextColor={C.ink3} multiline style={styles.input} accessibilityLabel={t('Izoh')} />
      <Button
        label={t('Baholash')}
        icon="check"
        loading={busy}
        onPress={async () => {
          setBusy(true);
          try {
            await lms.review({ task_id: r.task.id, student_id: r.student.id, score, feedback: fb.trim() || undefined });
            notify(t('Baholandi'), 'ok');
            onDone();
          } catch (e) {
            notify(e instanceof Error ? e.message : t('Xatolik'), 'bad');
          } finally {
            setBusy(false);
          }
        }}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  box: { padding: S.md, borderRadius: R.sm, backgroundColor: '#F4F6FB' },
  step: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.noneSoft, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 22, fontWeight: '700', color: C.ink },
  chip: { flex: 1, height: 44, borderRadius: R.sm, borderWidth: 1.5, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  input: { minHeight: 100, borderRadius: R.sm, borderWidth: 1.5, borderColor: C.line, backgroundColor: '#fff', paddingHorizontal: S.md, paddingTop: S.md, fontSize: 16, color: C.ink, textAlignVertical: 'top' },
});
