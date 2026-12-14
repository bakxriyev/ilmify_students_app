import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useAuth, useMe } from '@/lib/auth';
import { api } from '@/lib/api';
import { useChild } from '@/features/parent/child-context';
import { AttendanceView } from '@/features/learner/views';
import { HwMark, JournalSwitch } from '@/features/attendance/Grid';
import { coinsApi, lms, monthOf, useFeatures, type MarkCell, type MarkLesson } from '@/lib/lms';
import { useLoad } from '@/lib/use-load';
import { ChildPicker } from '@/features/parent/ChildPicker';
import { GroupMocks, LearnerMocks } from '@/features/exams/Exams';
import { Card, Chips, notify, Sheet, useLearner, useTeacherGroups } from '@/features/learn/shared';
import { Icon } from '@/ui/Icon';
import { Button, Empty, ErrorBox, haptic, Loading, MonthSwitcher, Screen, Segmented } from '@/ui/kit';
import { C, R, S, T } from '@/ui/theme';
import { t as tr } from '@/lib/i18n';

export type JView = 'att' | 'hw';
const WD = ['Ya', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh'];
const col = (v: number, pass: number) => (v >= 85 ? C.present : v >= pass ? C.warn : C.absent);

export default function Journal() {
  const { role } = useAuth();
  return role === 'teacher' ? <TeacherJournal /> : <StudentJournal />;
}

function Head({ l }: { l: MarkLesson }) {
  return (
    <View style={[styles.col, l.future && { opacity: 0.4 }]}>
      <Text style={styles.unit} numberOfLines={1}>{l.day_type === 'exam' ? tr('Imtihon') : l.unit ? l.unit.code || l.unit.title.slice(0, 5) : ' '}</Text>
      <Text style={[T.num, { fontSize: 15 }]}>{Number(l.date.slice(8))}</Text>
      <Text style={T.tiny}>{WD[new Date(`${l.date}T00:00:00`).getDay()]}</Text>
    </View>
  );
}

function Cell({ c, pass, view }: { c?: MarkCell; pass: number; view: JView }) {
  const absent = c?.present === false;
  let inner: React.ReactNode = <Text style={{ color: C.none }}>·</Text>;
  let bg: string | undefined;
  if (view === 'att') {
    if (absent) {
      inner = <Text style={{ fontSize: 11, fontWeight: '800', color: C.absent }}>{tr('yo‘q')}</Text>;
      bg = C.absentSoft;
    } else if (c?.present) {
      inner = <Icon name="check" size={15} color={C.present} weight="bold" />;
      bg = C.presentSoft;
    }
  } else if (c?.hw === null || c?.hw === -1 || typeof c?.hw === 'number') inner = <HwMark v={c.hw} />;
  else if (c) inner = <Text style={{ color: C.none }}>−</Text>;
  return <View style={[styles.cell, bg ? { backgroundColor: bg } : null]}>{inner}</View>;
}

/** Davomat and Uy ishlari in one journal: one switch, attendance first. */
export function ViewSwitch({ value, onChange }: { value: JView; onChange: (v: JView) => void }) {
  return <Segmented value={value} onChange={onChange} items={[{ key: 'att', label: tr('Davomat') }, { key: 'hw', label: tr('Uy ishlari') }]} />;
}

const attPct = (cells: MarkCell[]) => {
  const marked = cells.filter((c) => c.present !== null && c.present !== undefined);
  return marked.length ? Math.round((marked.filter((c) => c.present).length / marked.length) * 100) : null;
};

function Legend({ view }: { view: JView }) {
  return (
    <View style={styles.legend}>
      {view === 'att' ? (
        <>
          <Text style={T.small}><Text style={{ color: C.present, fontWeight: '800' }}>✓</Text> {tr('darsda bor')}</Text>
          <Text style={T.small}><Text style={{ color: C.absent, fontWeight: '800' }}>{tr('yo‘q')}</Text> {tr('darsda yo‘q')}</Text>
        </>
      ) : (
        <>
          <Text style={T.small}><Text style={{ color: C.present, fontWeight: '800' }}>%</Text> {tr('natija')}</Text>
          <Text style={T.small}><Text style={{ color: C.absent, fontWeight: '800' }}>✕</Text> {tr('vazifa yo‘q')}</Text>
          <Text style={T.small}><Text style={{ color: '#2F7FD6', fontWeight: '800' }}>?</Text> {tr('tekshirilmoqda')}</Text>
        </>
      )}
    </View>
  );
}

/** Opened from the home tile: the same one-grid journal as the tab (✓ / % switch in its corner). */
function StudentJournal() {
  const learner = useLearner();
  const f = useFeatures();
  const { id } = useMe();
  const { child } = useChild();
  const [tick, setTick] = useState(0);
  const q = useLoad(() => (learner.isParent ? Promise.resolve(child ?? null) : api.student(id)), [id, learner.isParent, child?.id]);
  return (
    <Screen back title={tr('Jurnal')} subtitle={learner.isParent ? learner.childName : tr('Davomat va uy ishlari')} refreshing={false} onRefresh={() => setTick((n) => n + 1)}>
      <ChildPicker />
      {q.loading || !learner.ready ? (
        <Loading />
      ) : q.error && !q.data ? (
        <ErrorBox message={q.error} onRetry={q.reload} />
      ) : q.data ? (
        <AttendanceView key={String(q.data.id)} student={q.data} tick={tick} />
      ) : (
        <Empty icon="table" title={tr('Guruh topilmadi')} />
      )}
      {f?.cd_mock && learner.ready ? <LearnerMocks studentId={learner.studentId} tick={tick} /> : null}
    </Screen>
  );
}

/** The month grid for a student (or a parent's child), per group. */
export function StudentMarks({ view, tick = 0 }: { view: JView; tick?: number }) {
  const learner = useLearner();
  const f = useFeatures();
  const [d, setD] = useState(new Date());
  const month = monthOf(d);
  const q = useLoad(() => lms.studentMarks(month, learner.studentId), [month, learner.studentId, learner.ready, tick]);
  const pass = f?.unlock_percent ?? 80;
  return (
    <>
      <MonthSwitcher date={d} onChange={setD} />
      {q.loading || !learner.ready ? (
        <Loading />
      ) : q.error && !q.data ? (
        <ErrorBox message={q.error} onRetry={q.reload} />
      ) : !q.data?.length ? (
        <Empty icon="table" title={tr('Guruh topilmadi')} />
      ) : (
        <>
          {q.data.map((g) => {
            const days = g.lessons.filter((l) => l.day_type !== 'holiday');
            const big = view === 'att' ? attPct(g.cells) : g.avg;
            return (
              <Card key={g.group.id} pad={0} style={{ overflow: 'hidden', gap: 0 }}>
                <View style={styles.gHead}>
                  <Text style={[T.head, { flex: 1 }]} numberOfLines={1}>{g.group.name}</Text>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={[T.num, { fontSize: 20, color: big === null ? C.none : col(big, view === 'att' ? 75 : pass) }]}>{big === null ? '—' : `${big}%`}</Text>
                    <Text style={T.tiny}>{view === 'att' ? tr('davomat') : `${tr('guruh')}: ${g.group_avg === null ? '—' : `${g.group_avg}%`}`}</Text>
                  </View>
                </View>
                {!days.length ? (
                  <Text style={[T.sub, { padding: S.lg }]}>{tr('Bu oyda dars yo‘q')}</Text>
                ) : (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ padding: S.sm, gap: 4 }}>
                    {days.map((l) => (
                      <View key={l.id} style={{ alignItems: 'center', gap: 6 }}>
                        <Head l={l} />
                        <Cell c={g.cells.find((c) => c.lesson_id === l.id)} pass={pass} view={view} />
                      </View>
                    ))}
                  </ScrollView>
                )}
              </Card>
            );
          })}
          <Legend view={view} />
        </>
      )}
    </>
  );
}

function TeacherJournal() {
  const groups = useTeacherGroups();
  const f = useFeatures();
  const [pick, setPick] = useState<number | null>(null);
  const group = pick ?? groups?.[0]?.id ?? null;
  const [d, setD] = useState(new Date());
  const month = monthOf(d);
  const q = useLoad(() => (group ? lms.marks(group, month) : Promise.resolve(null)), [group, month]);
  const [grant, setGrant] = useState<{ id: number; name: string } | null>(null);
  const [view, setView] = useState<JView>('att');
  const g = q.data;
  const days = g?.lessons.filter((l) => l.day_type !== 'holiday') || [];
  const pass = g?.unlock_percent ?? 80;

  return (
    <Screen back title={tr('Jurnal')} subtitle={tr('Guruh natijalari')} refreshing={q.refreshing} onRefresh={q.refresh}>
      {groups && groups.length > 1 ? <Chips value={group} items={groups.map((x) => ({ key: x.id, label: x.name }))} onChange={setPick} /> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.md, paddingHorizontal: S.xs }}>
        <Text style={[T.head, { flex: 1 }]}>{view === 'hw' ? tr('Uy ishi foizi') : tr('Davomat')}</Text>
        <JournalSwitch value={view} onChange={setView} />
      </View>
      <MonthSwitcher date={d} onChange={setD} />
      {!groups || q.loading ? (
        <Loading />
      ) : !groups.length ? (
        <Empty icon="groups" title={tr('Sizda guruh yo‘q')} />
      ) : q.error && !g ? (
        <ErrorBox message={q.error} onRetry={q.reload} />
      ) : !g?.rows.length ? (
        <Empty icon="people" title={tr('Guruhda o‘quvchi yo‘q')} />
      ) : (
        <>
          <Card pad={0} style={{ overflow: 'hidden', gap: 0 }}>
            <View style={{ flexDirection: 'row' }}>
              <View style={styles.names}>
                <View style={[styles.nameCell, { height: 64 }]}><Text style={T.tiny}>{tr('O‘QUVCHI')}</Text></View>
                {g.rows.map((r) => (
                  <Pressable
                    key={r.student.id}
                    disabled={!f?.coins}
                    onPress={() => setGrant({ id: r.student.id, name: `${r.student.first_name} ${r.student.last_name}` })}
                    accessibilityRole="button"
                    accessibilityLabel={f?.coins ? `${r.student.first_name}ga coin berish` : undefined}
                    style={styles.nameCell}>
                    <Text style={[T.body, { fontSize: 14, fontWeight: '600', flex: 1 }]} numberOfLines={1}>{r.student.first_name} {r.student.last_name[0] || ''}.</Text>
                    {f?.coins ? <Icon name="coin" size={14} color={C.warn} /> : null}
                  </Pressable>
                ))}
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View>
                  <View style={[styles.gridRow, { height: 64 }]}>
                    {days.map((l) => <Head key={l.id} l={l} />)}
                    <View style={[styles.col, { justifyContent: 'flex-end' }]}><Text style={T.tiny}>{tr('O‘RT.')}</Text></View>
                  </View>
                  {g.rows.map((r) => (
                    <View key={r.student.id} style={styles.gridRow}>
                      {days.map((l) => <Cell key={l.id} c={r.cells.find((c) => c.lesson_id === l.id)} pass={pass} view={view} />)}
                      {(() => {
                        const v = view === 'att' ? attPct(r.cells) : r.avg;
                        return <View style={styles.cell}><Text style={[T.num, { fontSize: 13, color: v === null ? C.none : col(v, view === 'att' ? 75 : pass) }]}>{v === null ? '—' : `${v}%`}</Text></View>;
                      })()}
                    </View>
                  ))}
                </View>
              </ScrollView>
            </View>
          </Card>
          <Legend view={view} />
          {f?.cd_mock ? <GroupMocks rows={g.rows} /> : null}
        </>
      )}
      {grant ? <GrantSheet who={grant} onClose={() => setGrant(null)} /> : null}
    </Screen>
  );
}

function GrantSheet({ who, onClose }: { who: { id: number; name: string }; onClose: () => void }) {
  const [amount, setAmount] = useState(10);
  const [minus, setMinus] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const value = minus ? -amount : amount;
  return (
    <Sheet open title={tr('Coin berish')} onClose={onClose}>
      <Text style={T.sub}>{who.name}</Text>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {[5, 10, 20, 50].map((v) => (
          <Pressable key={v} onPress={() => { haptic.tap(); setAmount(v); }} accessibilityRole="radio" accessibilityState={{ checked: amount === v }} style={[styles.amt, amount === v && { backgroundColor: '#FFC531', borderColor: '#FFC531' }]}>
            <Text style={[T.num, { fontSize: 17 }]}>{minus ? '−' : '+'}{v}</Text>
          </Pressable>
        ))}
      </View>
      <Pressable onPress={() => setMinus((m) => !m)} style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm }} accessibilityRole="switch" accessibilityState={{ checked: minus }}>
        <View style={[styles.box, minus && { backgroundColor: C.absent, borderColor: C.absent }]}>{minus ? <Icon name="check" size={12} color="#fff" weight="bold" /> : null}</View>
        <Text style={T.body}>{tr('Jarima (coin olib qo‘yish)')}</Text>
      </Pressable>
      <TextInput value={reason} onChangeText={setReason} placeholder={tr('Sabab: darsdagi faollik')} placeholderTextColor={C.ink3} style={styles.input} accessibilityLabel={tr('Sabab')} />
      <Button
        label={minus ? `${amount} coin olib qo‘yish` : `${amount} coin berish`}
        kind={minus ? 'danger' : 'primary'}
        loading={busy}
        onPress={async () => {
          setBusy(true);
          try {
            const r = await coinsApi.grant(who.id, value, reason.trim());
            notify(`${value > 0 ? '+' : ''}${value} coin · balans ${Math.floor(r.balance)}`, 'coin');
            onClose();
          } catch (e) {
            notify(e instanceof Error ? e.message : tr('Xatolik'), 'bad');
          } finally {
            setBusy(false);
          }
        }}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  col: { width: 52, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 4 },
  unit: { fontSize: 10.5, fontWeight: '800', color: '#2F7FD6', maxWidth: 50 },
  cell: { width: 52, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  gHead: { flexDirection: 'row', alignItems: 'center', gap: S.md, padding: S.lg, paddingBottom: S.sm },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: S.md, paddingHorizontal: S.xs },
  names: { width: 132, borderRightWidth: 1, borderRightColor: C.line, backgroundColor: 'rgba(255,255,255,0.6)' },
  nameCell: { height: 44, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: S.md, justifyContent: 'flex-start' },
  gridRow: { height: 44, flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 4 },
  amt: { flex: 1, height: 48, borderRadius: R.sm, borderWidth: 1.5, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  box: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  input: { minHeight: 48, borderRadius: R.sm, borderWidth: 1.5, borderColor: C.line, backgroundColor: '#fff', paddingHorizontal: S.md, fontSize: 16, color: C.ink },
});
