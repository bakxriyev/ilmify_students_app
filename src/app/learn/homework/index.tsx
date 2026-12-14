import { useState } from 'react';
import { StyleSheet, Text, TextInput } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { ddmm, homework, lms, monthOf, ymd, type Assignment, type UploadFile } from '@/lib/lms';
import { useAuth } from '@/lib/auth';
import { useLoad } from '@/lib/use-load';
import { ChildPicker } from '@/features/parent/ChildPicker';
import { Files } from '@/features/learn/Files';
import { Card, Chips, go, notify, Sheet, useLearner, useTeacherGroups } from '@/features/learn/shared';
import { Icon } from '@/ui/Icon';
import { Button, Empty, ErrorBox, IconButton, Loading, Pill, Row, Screen, Section } from '@/ui/kit';
import { C, R, S, T } from '@/ui/theme';
import { t } from '@/lib/i18n';

export default function HomeworkList() {
  const { role } = useAuth();
  return role === 'teacher' ? <TeacherList /> : <StudentList />;
}

function statusPill(a: Assignment) {
  const m = a.my;
  if (!m) return <Pill tone="warn" label={t('Bajarilmagan')} />;
  if (m.status === 'reviewed') return <Pill tone="present" icon="star" label={m.grade !== null ? `${m.grade}%` : t('Baholandi')} />;
  if (m.status === 'returned') return <Pill tone="absent" label={t('Qaytarildi')} />;
  return <Pill tone="accent" label={t('Yuborildi')} />;
}

function StudentList() {
  const learner = useLearner();
  const q = useLoad(() => homework.mine(learner.studentId), [learner.studentId, learner.ready]);
  const items = q.data?.items || [];
  const todo = items.filter((a) => !a.my || a.my.status === 'returned');
  const done = items.filter((a) => a.my && a.my.status !== 'returned');
  const list = (arr: Assignment[]) => (
    <Card pad={S.sm}>
      {arr.map((a, i) => (
        <Row key={a.id} last={i === arr.length - 1} onPress={() => go(`/learn/homework/${a.id}`)} title={a.title} subtitle={`${a.group_name ?? ''}${a.lesson_date ? ` · ${t('{d} darsi', { d: ddmm(a.lesson_date) })}` : ''}`} below={statusPill(a)} right={<Icon name="chevronRight" size={16} color={C.ink3} />} />
      ))}
    </Card>
  );
  return (
    <Screen back title={t('Uy vazifasi')} subtitle={learner.isParent ? learner.childName : undefined} refreshing={q.refreshing} onRefresh={q.refresh}>
      <ChildPicker />
      {q.loading || !learner.ready ? (
        <Loading />
      ) : q.error && !q.data ? (
        <ErrorBox message={q.error} onRetry={q.reload} />
      ) : !items.length ? (
        <Empty icon="homework" title={t('Uy vazifasi yo‘q')} text={t('Ustoz vazifa berganda shu yerda chiqadi.')} />
      ) : (
        <>
          {todo.length ? <Section title={`${t('Bajarish kerak')} · ${todo.length}`}>{list(todo)}</Section> : null}
          {done.length ? <Section title={t('Yuborilgan')}>{list(done)}</Section> : null}
        </>
      )}
    </Screen>
  );
}

function TeacherList() {
  const groups = useTeacherGroups();
  const [pick, setPick] = useState<number | null>(null);
  const group = pick ?? groups?.[0]?.id ?? null;
  const q = useLoad(() => (group ? homework.byGroup(group) : Promise.resolve([] as Assignment[])), [group]);
  const inbox = useLoad(() => homework.inbox(), []);
  const [creating, setCreating] = useState(false);

  return (
    <Screen
      back
      title={t('Uy vazifalari')}
      right={group ? <IconButton icon="plus" label={t('Yangi vazifa')} onPress={() => setCreating(true)} /> : undefined}
      refreshing={q.refreshing}
      onRefresh={() => {
        q.refresh();
        inbox.refresh();
      }}>
      {inbox.data?.length ? (
        <Section title={`${t('Tekshirish kerak')} · ${inbox.data.length}`}>
          <Card pad={S.sm}>
            {inbox.data.slice(0, 6).map((s, i, arr) => (
              <Row key={s.id} last={i === arr.length - 1} onPress={() => go(`/learn/homework/${s.assignment_id}`)} title={`${s.student.first_name} ${s.student.last_name}`} subtitle={`${s.assignment_title} · ${s.group_name}`} right={<Text style={T.small}>{ddmm(s.submitted_at)}</Text>} />
            ))}
          </Card>
        </Section>
      ) : null}
      {groups && groups.length > 1 ? <Chips value={group} items={groups.map((g) => ({ key: g.id, label: g.name }))} onChange={setPick} /> : null}
      {!groups || q.loading ? (
        <Loading />
      ) : !groups.length ? (
        <Empty icon="groups" title={t('Sizda guruh yo‘q')} />
      ) : q.error && !q.data ? (
        <ErrorBox message={q.error} onRetry={q.reload} />
      ) : !q.data?.length ? (
        <Empty icon="homework" title={t('Hali vazifa berilmagan')} text={t('Yuqoridagi + tugmasi bilan dars kuniga vazifa bering.')} />
      ) : (
        q.data.map((a, i) => (
          <Animated.View key={a.id} entering={FadeInDown.delay(Math.min(i, 6) * 40).duration(220)}>
            <Card pad={S.sm}>
              <Row
                last
                onPress={() => go(`/learn/homework/${a.id}`)}
                title={a.title}
                subtitle={a.lesson_date ? t('{d} darsi', { d: ddmm(a.lesson_date) }) : ddmm(a.created_at)}
                below={a.stats ? <Pill tone={a.stats.submitted > a.stats.reviewed ? 'warn' : 'none'} label={`${a.stats.submitted}/${a.stats.students} topshirdi · ${a.stats.reviewed} baholandi`} /> : undefined}
                right={<Icon name="chevronRight" size={16} color={C.ink3} />}
              />
            </Card>
          </Animated.View>
        ))
      )}
      {group ? (
        <CreateSheet
          open={creating}
          group={group}
          onClose={() => setCreating(false)}
          onDone={() => {
            setCreating(false);
            q.reload();
          }}
        />
      ) : null}
    </Screen>
  );
}

function CreateSheet({ open, group, onClose, onDone }: { open: boolean; group: number; onClose: () => void; onDone: () => void }) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [files, setFiles] = useState<UploadFile[]>([]);
  const [lesson, setLesson] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  // Dates fixed once per sheet: today, and three weeks back.
  const [{ today, since, months }] = useState(() => {
    const now = new Date();
    return {
      today: ymd(now),
      since: ymd(new Date(now.getTime() - 21 * 864e5)),
      months: [-1, 0, 1].map((n) => monthOf(new Date(now.getFullYear(), now.getMonth() + n, 1))),
    };
  });
  const lessons = useLoad(async () => {
    const all = await Promise.all(months.map((m) => lms.schedule(group, m).then((r) => r.lessons).catch(() => [])));
    return all.flat().filter((l) => l.day_type !== 'holiday');
  }, [group, open]);
  const near = (lessons.data || []).filter((l) => l.date >= since).slice(0, 14);
  const chosen = lesson ?? near.find((l) => l.date >= today)?.id ?? near[near.length - 1]?.id ?? null;

  return (
    <Sheet open={open} title={t('Yangi uy vazifasi')} onClose={onClose}>
      <Text style={T.small}>{t('Qaysi dars uchun')}</Text>
      {lessons.loading ? (
        <Text style={T.small}>{t('Yuklanmoqda…')}</Text>
      ) : !near.length ? (
        <Text style={[T.small, { color: C.absent }]}>{t('Dars jadvali topilmadi')}</Text>
      ) : (
        <Chips value={chosen} items={near.map((l) => ({ key: l.id, label: `${ddmm(l.date)}${l.date === today ? ` · ${t('bugun')}` : ''}` }))} onChange={setLesson} />
      )}
      <TextInput value={title} onChangeText={setTitle} placeholder={t('Sarlavha: 5-mashq, 12-bet')} placeholderTextColor={C.ink3} style={styles.input} accessibilityLabel={t('Sarlavha')} />
      <TextInput value={body} onChangeText={setBody} placeholder={t('Batafsil topshiriq (ixtiyoriy)')} placeholderTextColor={C.ink3} multiline style={[styles.input, { minHeight: 110, textAlignVertical: 'top', paddingTop: S.md }]} accessibilityLabel={t('Topshiriq matni')} />
      <Files files={files} setFiles={setFiles} />
      <Button
        label={t('Berish')}
        icon="send"
        loading={busy}
        disabled={!title.trim() || !chosen}
        onPress={async () => {
          if (!chosen) return;
          setBusy(true);
          try {
            await homework.create({ lesson_id: chosen, title: title.trim(), body: body.trim() || undefined, files });
            notify('Vazifa berildi', 'ok');
            setTitle('');
            setBody('');
            setFiles([]);
            setLesson(null);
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
  input: { minHeight: 48, borderRadius: R.sm, borderWidth: 1.5, borderColor: C.line, backgroundColor: '#fff', paddingHorizontal: S.md, fontSize: 16, color: C.ink },
});
