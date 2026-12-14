import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, fileUrl, request, type Student } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { dayLabel, fromKey, fullName, relativeDay, todayKey, weekday } from '@/lib/format';
import { useLoad } from '@/lib/use-load';
import { TopBar } from '@/features/shared/TopBar';
import { Backdrop, Glass } from '@/ui/Glass';
import { Icon } from '@/ui/Icon';
import { Avatar, Button, Empty, ErrorBox, haptic, Loading } from '@/ui/kit';
import { C, R, S, T } from '@/ui/theme';
import { t } from '@/lib/i18n';

interface Mark {
  present: boolean;
  reason: string;
  saved: boolean;
}

export default function LessonAttendance() {
  const insets = useSafeAreaInsets();
  const { accent } = useAuth();
  const { id, groupId, date, name } = useLocalSearchParams<{ id: string; groupId: string; date: string; name?: string }>();
  const lessonDay = date || todayKey();
  const future = lessonDay > todayKey();

  const q = useLoad(async () => {
    const [students, grid, trials] = await Promise.all([
      api.groupStudents(groupId),
      api.monthly(groupId, fromKey(lessonDay)),
      request<Trial[]>(`/intake/group/${groupId}`).catch(() => [] as Trial[]),
    ]);
    const att = Array.isArray(grid.attendance) ? {} : grid.attendance;
    const existing = att[String(id)] ?? {};
    const joins = grid.student_join_dates ?? {};
    const lesson = grid.lessons.find((l) => String(l.id) === String(id));
    // Only students who had joined by the lesson day (or were already marked for it).
    const roster = students
      .filter((s) => existing[String(s.id)] || !joins[String(s.id)] || joins[String(s.id)] <= lessonDay)
      .sort((a, b) => fullName(a).localeCompare(fullName(b)));
    return { roster, existing, lesson, trials };
  }, [id, groupId, lessonDay]);
  const [decided, setDecided] = useState<Record<string, 'accepted' | 'rejected'>>({});
  const trialOf = useMemo(() => {
    const m: Record<string, Trial> = {};
    for (const tr of q.data?.trials ?? []) m[String(tr.student.id)] = tr;
    return m;
  }, [q.data]);
  const openTrials = Object.values(trialOf).filter((tr) => !decided[String(tr.student.id)]).length;

  const [edits, setEdits] = useState<Record<string, { present: boolean; reason: string }>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);

  // Trial students first: the teacher decides on them in this lesson. Rejected ones leave the list.
  const list = useMemo(() => {
    const rows = (q.data?.roster ?? []).filter((s) => decided[String(s.id)] !== 'rejected');
    const isTrial = (s: Student) => !!trialOf[String(s.id)];
    return [...rows.filter(isTrial), ...rows.filter((s) => !isTrial(s))];
  }, [q.data, decided, trialOf]);

  /** Saved marks from the server, with this session's edits on top. Unmarked students start as present. */
  const marks = useMemo(() => {
    const out: Record<string, Mark> = {};
    for (const s of list) {
      const sid = String(s.id);
      const e = q.data?.existing[sid];
      const edit = edits[sid];
      out[sid] = edit
        ? { ...edit, saved: false }
        : e
          ? { present: e.is_present, reason: e.reason ?? '', saved: true }
          : { present: true, reason: '', saved: false };
    }
    return out;
  }, [list, q.data, edits]);

  const counts = useMemo(() => {
    let present = 0;
    let absent = 0;
    let unsaved = 0;
    for (const m of Object.values(marks)) {
      if (m.present) present++;
      else absent++;
      if (!m.saved) unsaved++;
    }
    return { present, absent, unsaved };
  }, [marks]);
  const alreadyMarked = q.data ? Object.keys(q.data.existing).length > 0 : false;

  const set = (sid: string, patch: Partial<Mark>) => {
    setSavedAt(null);
    setEdits((e) => {
      const cur = marks[sid];
      return { ...e, [sid]: { present: patch.present ?? cur.present, reason: patch.reason ?? cur.reason } };
    });
  };

  const all = (present: boolean) => {
    haptic.light();
    setSavedAt(null);
    const n: Record<string, { present: boolean; reason: string }> = {};
    for (const [sid, m] of Object.entries(marks)) n[sid] = { present, reason: present ? '' : m.reason };
    setEdits(n);
  };

  const save = async () => {
    if (!list.length || saving || !q.data) return;
    setSaving(true);
    setError(null);
    const payload = list.map((s) => {
      const m = marks[String(s.id)];
      const reason = !m.present && m.reason.trim() ? m.reason.trim() : undefined;
      return { student_id: Number(s.id), is_present: m.present, ...(reason ? { reason } : {}) };
    });
    try {
      await api.markAttendance(Number(id), payload);
      haptic.success();
      const existing = { ...q.data.existing };
      for (const p of payload) existing[String(p.student_id)] = { is_present: p.is_present, reason: p.reason };
      q.setData({ ...q.data, existing });
      setEdits({});
      setSavedAt(Date.now());
      setTimeout(() => router.canGoBack() && router.back(), 900);
    } catch (e: any) {
      haptic.warn();
      setError(e?.message ?? 'Saqlab bo‘lmadi');
    } finally {
      setSaving(false);
    }
  };

  const subtitle = `${relativeDay(lessonDay) === t('Bugun') ? `${t('Bugun')} · ` : ''}${weekday(lessonDay)}, ${dayLabel(lessonDay)}${
    q.data?.lesson?.start_time ? ` · ${q.data.lesson.start_time.slice(0, 5)}` : ''
  }`;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Backdrop accent={accent.tint} glow={accent.glow} />
      <FlatList
        data={q.loading || (q.error && !q.data) ? [] : list}
        keyExtractor={(s) => String(s.id)}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingHorizontal: S.lg, paddingTop: insets.top + S.md, paddingBottom: insets.bottom + 150, gap: S.sm }}
        refreshControl={<RefreshControl refreshing={q.refreshing} onRefresh={q.refresh} tintColor={accent.tint} colors={[accent.tint]} progressViewOffset={insets.top} />}
        ListHeaderComponent={
          <View style={{ gap: S.md, marginBottom: S.sm }}>
            <TopBar title={name || 'Davomat'} subtitle={subtitle} />
            {q.loading ? <Loading /> : null}
            {q.error && !q.data ? <ErrorBox message={q.error} onRetry={q.reload} /> : null}
            {future ? (
              <Banner icon="clock" tone={accent.deep} bg={accent.soft} text={t('Bu dars hali bo‘lmagan. Davomatni dars kuni belgilaysiz.')} />
            ) : null}
            {openTrials > 0 ? (
              <Banner icon="pending" tone={C.warn} bg={C.warnSoft} text={t('{n} ta yangi o‘quvchi sinov darsida. Dars oxirida qabul qiling yoki sababini yozib rad eting.', { n: openTrials })} />
            ) : null}
            {q.data && !future && list.length ? (
              <>
                {!alreadyMarked ? (
                  <Banner icon="pending" tone={C.warn} bg={C.warnSoft} text={t('Hamma “keldi” deb turibdi. Kelmaganlarni bosib belgilang va saqlang.')} />
                ) : null}
                <View style={styles.bulk}>
                  <Pressable onPress={() => all(true)} style={[styles.bulkBtn, { backgroundColor: C.presentSoft }]} accessibilityRole="button">
                    <Icon name="checkAll" size={16} color={C.present} />
                    <Text style={[styles.bulkText, { color: C.present }]}>{t('Hammasi keldi')}</Text>
                  </Pressable>
                  <Pressable onPress={() => all(false)} style={[styles.bulkBtn, { backgroundColor: C.absentSoft }]} accessibilityRole="button">
                    <Icon name="xCircle" size={16} color={C.absent} />
                    <Text style={[styles.bulkText, { color: C.absent }]}>{t('Hammasi kelmadi')}</Text>
                  </Pressable>
                </View>
              </>
            ) : null}
          </View>
        }
        ListEmptyComponent={q.data ? <Empty icon="groups" title={t('Guruhda o‘quvchi yo‘q')} /> : undefined}
        renderItem={({ item, index }) => (
          <StudentMark
            s={item}
            n={index + 1}
            m={marks[String(item.id)]}
            disabled={future}
            onToggle={(present) => {
              haptic.tap();
              set(String(item.id), { present, reason: present ? '' : marks[String(item.id)]?.reason ?? '' });
            }}
            onReason={(reason) => set(String(item.id), { reason })}
            trial={trialOf[String(item.id)]}
            decided={decided[String(item.id)]}
            onDecided={(st) => setDecided((d) => ({ ...d, [String(item.id)]: st }))}
          />
        )}
      />

      {q.data && list.length && !future ? (
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, S.md) }]}>
          <Glass radius={R.xl} strong style={styles.footerCard}>
            {error ? (
              <Text style={[T.small, { color: C.absent, textAlign: 'center' }]} accessibilityLiveRegion="polite">
                {error}
              </Text>
            ) : null}
            <View style={styles.footerRow}>
              <View style={{ flex: 1 }}>
                <Text style={[T.num, { fontSize: 17 }]}>
                  <Text style={{ color: C.present }}>{counts.present} keldi</Text>
                  <Text style={{ color: C.ink3 }}> · </Text>
                  <Text style={{ color: C.absent }}>{counts.absent} kelmadi</Text>
                </Text>
                <Text style={T.small}>
                  {savedAt ? 'Saqlandi' : counts.unsaved ? `${counts.unsaved} ta o‘zgarish saqlanmagan` : 'Hammasi saqlangan'}
                </Text>
              </View>
              <Button
                label={savedAt ? 'Saqlandi' : 'Saqlash'}
                icon={savedAt ? 'check' : undefined}
                onPress={save}
                loading={saving}
                disabled={!!savedAt || counts.unsaved === 0}
              />
            </View>
          </Glass>
        </View>
      ) : null}
    </View>
  );
}

function Banner({ icon, tone, bg, text }: { icon: 'clock' | 'pending'; tone: string; bg: string; text: string }) {
  return (
    <View style={[styles.banner, { backgroundColor: bg }]}>
      <Icon name={icon} size={16} color={tone} />
      <Text style={[T.small, { color: tone, flex: 1, fontWeight: '600' }]}>{text}</Text>
    </View>
  );
}

function StudentMark({
  s,
  n,
  m,
  disabled,
  onToggle,
  onReason,
  trial,
  decided,
  onDecided,
}: {
  s: Student;
  n: number;
  m?: Mark;
  disabled: boolean;
  onToggle: (present: boolean) => void;
  onReason: (r: string) => void;
  trial?: Trial;
  decided?: 'accepted' | 'rejected';
  onDecided: (s: 'accepted' | 'rejected') => void;
}) {
  const present = m?.present ?? true;
  return (
    <Animated.View layout={LinearTransition.duration(180)}>
      <Glass radius={R.md} style={[styles.item, !present && { borderColor: '#F7B8C2' }]}>
        <Pressable
          disabled={disabled}
          onPress={() => onToggle(!present)}
          style={styles.itemRow}
          accessibilityRole="switch"
          accessibilityState={{ checked: present, disabled }}
          accessibilityLabel={`${fullName(s)}, ${present ? 'keldi' : 'kelmadi'}`}>
          <Text style={styles.n}>{n}</Text>
          <Avatar uri={fileUrl(s.photo, 'students')} person={s} size={38} />
          <Text style={[T.head, { flex: 1 }]} numberOfLines={1}>
            {fullName(s)}
          </Text>
          <View style={[styles.toggle, { backgroundColor: present ? C.present : C.absent }, disabled && { opacity: 0.35 }]}>
            <Icon name={present ? 'check' : 'close'} size={16} color="#fff" weight="bold" />
            <Text style={styles.toggleText}>{present ? 'Keldi' : 'Yo‘q'}</Text>
          </View>
        </Pressable>
        {!present && !disabled ? (
          <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut.duration(120)}>
            <TextInput
              value={m?.reason ?? ''}
              onChangeText={onReason}
              placeholder={t('Sababi (ixtiyoriy): kasal, safarda…')}
              placeholderTextColor={C.ink3}
              style={styles.reason}
              accessibilityLabel={`${fullName(s)} kelmaganligi sababi`}
              returnKeyType="done"
            />
          </Animated.View>
        ) : null}
        {trial ? <TrialDecision trial={trial} name={fullName(s)} done={decided} onDone={onDecided} /> : null}
      </Glass>
    </Animated.View>
  );
}

/** A trial lesson the admin booked: the group's teacher accepts the student or rejects with a reason. */
interface Trial { id: number; status: 'pending' | 'accepted' | 'rejected'; date: string; can_decide: boolean; student: { id: number } }

function TrialDecision({ trial, name, done, onDone }: { trial: Trial; name: string; done?: 'accepted' | 'rejected'; onDone: (s: 'accepted' | 'rejected') => void }) {
  const [mode, setMode] = useState<'idle' | 'reject'>('idle');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const act = async (kind: 'accept' | 'reject') => {
    if (busy) return;
    if (kind === 'reject' && note.trim().length < 3) {
      haptic.warn();
      setErr(t('Rad etish sababini yozing'));
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      await request(`/intake/${trial.id}/${kind}`, { method: 'POST', body: kind === 'reject' ? { note: note.trim() } : {} });
      haptic.success();
      onDone(kind === 'accept' ? 'accepted' : 'rejected');
    } catch (e: any) {
      haptic.warn();
      setErr(e?.message ?? t('Saqlab bo‘lmadi'));
    } finally {
      setBusy(false);
    }
  };
  if (done === 'accepted') {
    return (
      <View style={[styles.trial, { backgroundColor: C.presentSoft, flexDirection: 'row', alignItems: 'center', gap: S.sm }]}>
        <Icon name="checkCircle" size={17} color={C.present} />
        <Text style={[T.body, { color: C.present, fontWeight: '700', fontSize: 15 }]}>{t('Qabul qilindi: jurnalga qo‘shildi')}</Text>
      </View>
    );
  }
  return (
    <Animated.View entering={FadeIn.duration(160)} style={[styles.trial, { backgroundColor: C.warnSoft }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Icon name="pending" size={15} color={C.warn} />
        <Text style={{ color: C.warn, fontSize: 12, fontWeight: '800', letterSpacing: 0.6 }}>{t('Sinov darsi').toUpperCase()}</Text>
      </View>
      {!trial.can_decide ? (
        <Text style={[T.small, { color: C.ink2, marginTop: 4 }]}>{t('Qarorni sinov darsi kuni ({d}) qilasiz.', { d: dayLabel(trial.date) })}</Text>
      ) : mode === 'idle' ? (
        <>
          <Text style={[T.body, { color: C.ink2, fontSize: 15, marginTop: 4 }]}>{t('{n} guruhga qabul qilinsinmi?', { n: name })}</Text>
          <View style={styles.trialBtns}>
            <Pressable disabled={busy} onPress={() => act('accept')} style={[styles.trialBtn, { backgroundColor: C.present }]} accessibilityRole="button">
              <Icon name="check" size={16} color="#fff" weight="bold" />
              <Text style={[styles.trialBtnText, { color: '#fff' }]}>{t('Qabul qilish')}</Text>
            </Pressable>
            <Pressable disabled={busy} onPress={() => setMode('reject')} style={[styles.trialBtn, { backgroundColor: '#fff' }]} accessibilityRole="button">
              <Icon name="close" size={16} color={C.absent} weight="bold" />
              <Text style={[styles.trialBtnText, { color: C.absent }]}>{t('Rad etish')}</Text>
            </Pressable>
          </View>
        </>
      ) : (
        <>
          <TextInput
            value={note}
            onChangeText={setNote}
            autoFocus
            multiline
            placeholder={t('Sababi: masalan, darajasi past, boshlang‘ich guruh kerak')}
            placeholderTextColor={C.ink3}
            style={[styles.reason, { marginLeft: 0, marginBottom: 0, marginTop: S.sm, height: 64, paddingTop: 10, textAlignVertical: 'top' }]}
            accessibilityLabel={t('{n}ni rad etish sababi', { n: name })}
          />
          <View style={styles.trialBtns}>
            <Pressable disabled={busy} onPress={() => { setMode('idle'); setErr(null); }} style={[styles.trialBtn, { backgroundColor: '#fff' }]} accessibilityRole="button">
              <Text style={[styles.trialBtnText, { color: C.ink2 }]}>{t('Orqaga')}</Text>
            </Pressable>
            <Pressable disabled={busy} onPress={() => act('reject')} style={[styles.trialBtn, { backgroundColor: C.absent }]} accessibilityRole="button">
              <Text style={[styles.trialBtnText, { color: '#fff' }]}>{busy ? '…' : t('Rad etish')}</Text>
            </Pressable>
          </View>
        </>
      )}
      {err ? <Text style={[T.small, { color: C.absent, fontWeight: '700', marginTop: 6 }]}>{err}</Text> : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center', gap: S.sm, padding: S.md, borderRadius: R.sm },
  bulk: { flexDirection: 'row', gap: S.sm },
  bulkBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 44, borderRadius: R.pill },
  bulkText: { fontSize: 14, fontWeight: '700' },
  item: { paddingHorizontal: S.md },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: S.md, minHeight: 60 },
  n: { width: 22, textAlign: 'right', fontSize: 13, fontWeight: '700', color: C.ink3, fontVariant: ['tabular-nums'] },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 36, paddingHorizontal: 12, borderRadius: R.pill, minWidth: 86, justifyContent: 'center' },
  toggleText: { color: '#fff', fontSize: 14, fontWeight: '800' },
  reason: {
    height: 42,
    marginBottom: S.md,
    marginLeft: 34,
    paddingHorizontal: S.md,
    borderRadius: R.sm,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderWidth: 1,
    borderColor: C.line,
    fontSize: 15,
    color: C.ink,
  },
  trial: { marginLeft: 34, marginBottom: S.md, padding: S.md, borderRadius: R.md },
  trialBtns: { flexDirection: 'row', gap: S.sm, marginTop: S.sm },
  trialBtn: { flex: 1, height: 42, borderRadius: R.pill, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  trialBtnText: { fontSize: 14, fontWeight: '800' },
  footer: { position: 'absolute', left: S.md, right: S.md, bottom: 0 },
  footerCard: { padding: S.md, paddingLeft: S.lg, gap: S.sm },
  footerRow: { flexDirection: 'row', alignItems: 'center', gap: S.md },
});
