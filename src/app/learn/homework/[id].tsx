import { play } from '@/lib/sound';
import { useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import * as WebBrowser from 'expo-web-browser';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { ddmm, homework, mediaUrl, type Assignment, type Attachment, type Submission, type UploadFile } from '@/lib/lms';
import { useAuth } from '@/lib/auth';
import { useLoad } from '@/lib/use-load';
import { Files } from '@/features/learn/Files';
import { Card, notify, Sheet, useLearner } from '@/features/learn/shared';
import { Icon } from '@/ui/Icon';
import { Avatar, Button, ErrorBox, haptic, Loading, Pill, Row, Screen, Section } from '@/ui/kit';
import { C, R, S, T } from '@/ui/theme';
import { t } from '@/lib/i18n';

export default function HomeworkDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { role } = useAuth();
  const learner = useLearner();
  const q = useLoad(() => homework.detail(Number(id), learner.studentId), [id, learner.studentId]);
  const a = q.data;
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      <Screen back title={a?.title || t('Uy vazifasi')} subtitle={a ? `${a.group_name ?? ''}${a.lesson_date ? ` · ${t('{d} darsi', { d: ddmm(a.lesson_date) })}` : ''}` : undefined} refreshing={q.refreshing} onRefresh={q.refresh}>
        {q.loading ? (
          <Loading />
        ) : q.error && !a ? (
          <ErrorBox message={q.error} onRetry={q.reload} />
        ) : a ? (
          <>
            {a.body || a.attachments.length ? (
              <Card>
                {a.body ? <Text style={[T.body, { lineHeight: 24 }]}>{a.body}</Text> : null}
                <Attachments list={a.attachments} />
                {a.teacher ? <Text style={T.small}>Ustoz: {a.teacher}</Text> : null}
              </Card>
            ) : null}
            {role === 'teacher' ? <Teacher a={a} reload={q.reload} /> : <Student a={a} canSubmit={learner.isStudent} onSent={q.reload} />}
          </>
        ) : null}
      </Screen>
    </KeyboardAvoidingView>
  );
}

function Attachments({ list }: { list: Attachment[] }) {
  if (!list?.length) return null;
  const imgs = list.filter((f) => f.type?.startsWith('image/'));
  const rest = list.filter((f) => !f.type?.startsWith('image/'));
  const open = (f: Attachment) => {
    const u = mediaUrl(f.url);
    if (u) WebBrowser.openBrowserAsync(u).catch(() => {});
  };
  return (
    <View style={{ gap: S.sm }}>
      {imgs.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {imgs.map((f) => (
            <Pressable key={f.url} onPress={() => open(f)} accessibilityRole="imagebutton" accessibilityLabel={f.name}>
              <Image source={mediaUrl(f.url)} style={styles.thumb} contentFit="cover" />
            </Pressable>
          ))}
        </View>
      ) : null}
      {rest.map((f) => (
        <Pressable key={f.url} onPress={() => open(f)} style={styles.fileRow} accessibilityRole="link">
          <Icon name="file" size={16} color={C.ink2} />
          <Text style={[T.body, { flex: 1, fontSize: 15 }]} numberOfLines={1}>{f.name}</Text>
          <Icon name="chevronRight" size={14} color={C.ink3} />
        </Pressable>
      ))}
    </View>
  );
}

function Result({ s }: { s: Submission }) {
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm }}>
        <Text style={[T.head, { flex: 1 }]}>{t('Sizning javobingiz')}</Text>
        {s.status === 'reviewed' ? <Pill tone="present" icon="star" label={s.grade !== null ? `${s.grade}%` : t('Baholandi')} /> : s.status === 'returned' ? <Pill tone="absent" label={t('Qaytarildi')} /> : <Pill tone="accent" label={t('Tekshirilmoqda')} />}
      </View>
      {s.text ? <Text style={T.body}>{s.text}</Text> : null}
      <Attachments list={s.attachments} />
      {s.feedback ? (
        <View style={[styles.fb, { backgroundColor: s.status === 'returned' ? C.absentSoft : C.presentSoft }]}>
          <Text style={[T.small, { color: C.ink2 }]}>{t('Ustoz izohi')}</Text>
          <Text style={T.body}>{s.feedback}</Text>
        </View>
      ) : null}
      <Text style={T.small}>Yuborilgan: {ddmm(s.submitted_at)}</Text>
    </Card>
  );
}

function Student({ a, canSubmit, onSent }: { a: Assignment; canSubmit: boolean; onSent: () => void }) {
  const s = a.submission;
  const [text, setText] = useState(s?.status === 'returned' ? s.text : '');
  const [files, setFiles] = useState<UploadFile[]>([]);
  const [busy, setBusy] = useState(false);
  const open = canSubmit && (!s || s.status === 'returned');
  return (
    <>
      {s ? <Result s={s} /> : null}
      {open ? (
        <Section title={s ? t('Qayta yuborish') : t('Javob yuborish')}>
          <Card>
            <TextInput value={text} onChangeText={setText} placeholder={t('Javob matni (ixtiyoriy)')} placeholderTextColor={C.ink3} multiline style={styles.input} accessibilityLabel={t('Javob matni')} />
            <Files files={files} setFiles={setFiles} />
            <Button
              label={t('Yuborish')}
              icon="send"
              loading={busy}
              disabled={!text.trim() && !files.length}
              onPress={async () => {
                setBusy(true);
                try {
                  await homework.submit(a.id, text.trim(), files);
                  play('complete');
                  notify(t('Ustozga yuborildi'), 'ok');
                  setFiles([]);
                  onSent();
                } catch (e) {
                  notify(e instanceof Error ? e.message : t('Xatolik'), 'bad');
                } finally {
                  setBusy(false);
                }
              }}
            />
          </Card>
        </Section>
      ) : null}
    </>
  );
}

type StudentRow = NonNullable<Assignment['students']>[number];

function Teacher({ a, reload }: { a: Assignment; reload: () => void }) {
  const [open, setOpen] = useState<StudentRow | null>(null);
  const rows = a.students || [];
  const sent = rows.filter((r) => r.submission);
  const missing = rows.filter((r) => !r.submission);
  return (
    <>
      <Section title={`Topshirdi · ${sent.length}/${rows.length}`}>
        <Card pad={S.sm}>
          {!sent.length ? <Text style={[T.sub, { padding: S.md }]}>{t('Hali hech kim topshirmadi')}</Text> : null}
          {sent.map((r, i) => {
            const s = r.submission!;
            return (
              <Row
                key={r.student.id}
                last={i === sent.length - 1}
                onPress={() => setOpen(r)}
                left={<Avatar uri={mediaUrl(r.student.photo)} person={r.student} size={38} />}
                title={`${r.student.first_name} ${r.student.last_name}`}
                subtitle={ddmm(s.submitted_at)}
                right={s.status === 'reviewed' ? <Pill tone="present" label={s.grade !== null ? `${s.grade}%` : '✓'} /> : s.status === 'returned' ? <Pill tone="absent" label={t('Qaytarildi')} /> : <Pill tone="warn" label={t('Tekshiring')} />}
              />
            );
          })}
        </Card>
      </Section>
      {missing.length ? (
        <Section title={`Topshirmagan · ${missing.length}`}>
          <Card pad={S.sm}>
            {missing.map((r, i) => (
              <Row key={r.student.id} last={i === missing.length - 1} left={<Avatar uri={mediaUrl(r.student.photo)} person={r.student} size={38} />} title={`${r.student.first_name} ${r.student.last_name}`} />
            ))}
          </Card>
        </Section>
      ) : null}
      {open?.submission ? (
        <ReviewSheet
          row={open}
          onClose={() => setOpen(null)}
          onDone={() => {
            setOpen(null);
            reload();
          }}
        />
      ) : null}
    </>
  );
}

function ReviewSheet({ row, onClose, onDone }: { row: StudentRow; onClose: () => void; onDone: () => void }) {
  const s = row.submission!;
  const [grade, setGrade] = useState<number>(s.grade ?? 80);
  const [fb, setFb] = useState(s.feedback || '');
  const [busy, setBusy] = useState<'reviewed' | 'returned' | null>(null);
  const send = async (status: 'reviewed' | 'returned') => {
    if (status === 'returned' && !fb.trim()) {
      notify(t('Qaytarish uchun izoh yozing'), 'bad');
      return;
    }
    setBusy(status);
    try {
      await homework.review(s.id, { status, grade: status === 'reviewed' ? grade : undefined, feedback: fb.trim() || undefined });
      notify(status === 'reviewed' ? t('Baholandi') : t('Qaytarildi'), 'ok');
      onDone();
    } catch (e) {
      notify(e instanceof Error ? e.message : t('Xatolik'), 'bad');
    } finally {
      setBusy(null);
    }
  };
  return (
    <Sheet open title={`${row.student.first_name} ${row.student.last_name}`} onClose={onClose}>
      {s.text ? <Text style={[T.body, styles.answer]}>{s.text}</Text> : null}
      <Attachments list={s.attachments} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.md }}>
        <Text style={[T.small, { flex: 1 }]}>{t('Baho')}</Text>
        <Pressable onPress={() => setGrade((g) => Math.max(0, g - 5))} hitSlop={8} accessibilityLabel={t('5 kamaytirish')} style={styles.step}><Text style={styles.stepText}>−</Text></Pressable>
        <Text style={[T.num, { fontSize: 28, minWidth: 74, textAlign: 'center' }]}>{grade}%</Text>
        <Pressable onPress={() => setGrade((g) => Math.min(100, g + 5))} hitSlop={8} accessibilityLabel={t('5 oshirish')} style={styles.step}><Text style={styles.stepText}>+</Text></Pressable>
      </View>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {[100, 90, 80, 70, 60, 50].map((g) => (
          <Pressable key={g} onPress={() => { haptic.tap(); setGrade(g); }} accessibilityRole="radio" accessibilityState={{ checked: grade === g }} style={[styles.grade, grade === g && { backgroundColor: C.ink, borderColor: C.ink }]}>
            <Text style={[T.num, { fontSize: 15, color: grade === g ? '#fff' : C.ink }]}>{g}</Text>
          </Pressable>
        ))}
      </View>
      <TextInput value={fb} onChangeText={setFb} placeholder={t('Izoh')} placeholderTextColor={C.ink3} multiline style={styles.input} accessibilityLabel={t('Izoh')} />
      <View style={{ flexDirection: 'row', gap: S.sm }}>
        <Button label={t('Qaytarish')} kind="danger" loading={busy === 'returned'} disabled={!!busy} onPress={() => send('returned')} style={{ flex: 1 }} />
        <Button label={t('Baholash')} icon="check" loading={busy === 'reviewed'} disabled={!!busy} onPress={() => send('reviewed')} style={{ flex: 1 }} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  thumb: { width: 92, height: 92, borderRadius: R.sm, backgroundColor: C.noneSoft },
  fileRow: { flexDirection: 'row', alignItems: 'center', gap: S.sm, minHeight: 44, paddingHorizontal: S.md, borderRadius: R.sm, backgroundColor: C.noneSoft },
  fb: { gap: 2, padding: S.md, borderRadius: R.sm },
  input: { minHeight: 110, borderRadius: R.sm, borderWidth: 1.5, borderColor: C.line, backgroundColor: '#fff', paddingHorizontal: S.md, paddingTop: S.md, fontSize: 16, color: C.ink, textAlignVertical: 'top' },
  answer: { padding: S.md, borderRadius: R.sm, backgroundColor: '#F4F6FB' },
  step: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.noneSoft, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 22, fontWeight: '700', color: C.ink },
  grade: { flex: 1, height: 44, borderRadius: R.sm, borderWidth: 1.5, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
});
