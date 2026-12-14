/*
 * IELTS CD mock in the apps: a student (or a parent for their child) books an exam day and a speaking
 * time, then reads the result with every answer against the key, the writing and the examiners' notes.
 * Teachers see their group's bands in the journal.
 */
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { mediaUrl } from '@/lib/lms';
import { useAuth } from '@/lib/auth';
import { band, mock, tk, when, type Bands, type ExamDetail, type MockMark, type MockSkill, type MyExam, type OpenSession, type Option, type QGroup, type Question, type Slot } from '@/lib/mock';
import { useLoad } from '@/lib/use-load';
import { t } from '@/lib/i18n';
import { ChildPicker } from '@/features/parent/ChildPicker';
import { Card, Chips, notify, Sheet, useLearner } from '@/features/learn/shared';
import { confirm } from '@/features/shared/Profile';
import { Icon } from '@/ui/Icon';
import { Button, Empty, ErrorBox, haptic, Loading, Pill, Screen, Section, Segmented, Skeleton, Tap, useAccent } from '@/ui/kit';
import { C, R, S, T } from '@/ui/theme';

/** Band colour: 7+ green, 5.5+ the role accent, lower amber, none grey. */
function useBandTone() {
  const a = useAccent();
  return (v: number | null | undefined) =>
    v === null || v === undefined ? { fg: C.none, bg: C.noneSoft } : v >= 7 ? { fg: C.present, bg: C.presentSoft } : v >= 5.5 ? { fg: a.deep, bg: a.soft } : { fg: C.warn, bg: C.warnSoft };
}

function BandBox({ v, big }: { v: number | null | undefined; big?: boolean }) {
  const tone = useBandTone()(v);
  return (
    <View style={[styles.band, big ? styles.bandBig : null, { backgroundColor: tone.bg }]}>
      <Text style={[T.num, { fontSize: big ? 26 : 15, color: tone.fg }]}>{band(v)}</Text>
    </View>
  );
}

function SkillBands({ r }: { r: Pick<Bands, 'listening' | 'reading' | 'writing' | 'speaking'> }) {
  const items: [string, number | null][] = [['L', r.listening], ['R', r.reading], ['W', r.writing], ['S', r.speaking]];
  return (
    <View style={styles.skills}>
      {items.map(([k, v]) => (
        <View key={k} style={styles.skill}>
          <Text style={[T.small, { fontWeight: '700' }]}>{k}</Text>
          <BandBox v={v} />
        </View>
      ))}
    </View>
  );
}

function DayTile({ iso }: { iso: string }) {
  const a = useAccent();
  const d = tk(iso);
  return (
    <View style={[styles.day, { backgroundColor: a.soft }]}>
      <Text style={[T.num, { fontSize: 20, color: a.deep }]}>{d.n}</Text>
      <Text style={[T.tiny, { color: a.deep, fontWeight: '800', textTransform: 'uppercase' }]}>{d.month.slice(0, 3)}</Text>
    </View>
  );
}

/* ------------------------------------------------------------------- list */

export function ExamsScreen() {
  const learner = useLearner();
  const sid = learner.studentId;
  const q = useLoad(async () => {
    if (!learner.ready || (learner.isParent && !sid)) return null;
    const [my, open] = await Promise.all([mock.my(sid), mock.open(sid)]);
    return { my, open };
  }, [sid, learner.ready]);
  const [slotFor, setSlotFor] = useState<MyExam | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const act = async (key: string, fn: () => Promise<unknown>, ok: string) => {
    setBusy(key);
    try {
      await fn();
      haptic.success();
      notify(ok, 'ok');
      q.reload();
    } catch (e) {
      notify(e instanceof Error ? e.message : t('Xatolik'), 'bad');
    } finally {
      setBusy(null);
    }
  };

  const my = q.data?.my ?? [];
  const upcoming = my.filter((x) => x.status === 'scheduled' || x.status === 'live').reverse();
  const done = my.filter((x) => x.status === 'finished');
  const open = (q.data?.open ?? []).filter((s) => !s.my_booking_id);
  const next = upcoming[0]?.starts_at ?? open[0]?.starts_at;
  const bands = done.map((x) => (x.published ? x.result?.overall : null)).filter((v): v is number => v !== null && v !== undefined);
  const best = bands.length ? Math.max(...bands) : null;
  const tone = useBandTone();

  return (
    <Screen back title="IELTS mock" subtitle={learner.isParent ? learner.childName : t('CD imtihon')} refreshing={q.refreshing} onRefresh={q.refresh}>
      <ChildPicker />
      {q.loading || !learner.ready ? (
        <Loading />
      ) : q.error && !q.data ? (
        <ErrorBox message={q.error} onRetry={q.reload} />
      ) : learner.isParent && !sid ? (
        <Empty icon="family" title={t('Farzand biriktirilmagan')} />
      ) : (
        <>
          <Card style={{ flexDirection: 'row', gap: 0, paddingVertical: S.md }}>
            <SumCell value={String(done.filter((x) => x.submitted !== false).length)} label={t('Topshirilgan')} />
            <SumCell value={band(best)} label={t('Eng yuqori band')} color={tone(best).fg} line />
            <SumCell value={next ? `${tk(next).n} ${tk(next).month.slice(0, 3)}` : '—'} label={t('Keyingi mock')} line />
          </Card>

          {done.length ? (
            <Section title={t('Natijalar')}>
              {done.map((x) => <ResultCard key={x.booking_id} x={x} />)}
            </Section>
          ) : null}

          {upcoming.length ? (
            <Section title={t('Yozilganlarim')}>
              {upcoming.map((x) => (
                <Card key={x.booking_id}>
                  <View style={styles.rowTop}>
                    <DayTile iso={x.starts_at} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={T.head} numberOfLines={1}>{x.title}</Text>
                      <Text style={T.small}>{tk(x.starts_at).week}, {tk(x.starts_at).time} · Listening, Reading, Writing</Text>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                        {x.status === 'live' ? <Pill tone="absent" icon="play" label={t('Ketmoqda')} /> : null}
                        {x.price > 0 ? <Pill tone={x.paid ? 'present' : 'warn'} icon={x.paid ? 'check' : 'wallet'} label={x.paid ? t('To‘langan') : t('Kassada to‘lanadi')} /> : null}
                      </View>
                    </View>
                  </View>
                  <View style={styles.speak}>
                    <Icon name="mic" size={18} color={x.speaking ? C.present : C.ink3} />
                    <View style={{ flex: 1 }}>
                      <Text style={[T.body, { fontWeight: '600', fontSize: 15 }]}>{x.speaking ? `Speaking: ${when(x.speaking.at)}` : t('Speaking vaqti tanlanmagan')}</Text>
                      {x.speaking?.room ? <Text style={T.small}>{x.speaking.room}</Text> : null}
                    </View>
                    <Button kind="glass" label={x.speaking ? t('O‘zgartirish') : t('Tanlash')} onPress={() => setSlotFor(x)} />
                  </View>
                  {x.status === 'scheduled' ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm }}>
                      <Text style={[T.small, { flex: 1 }]}>{t('Imtihon kuni markazga keling: kompyuterda telefon raqamingizni kiritasiz.')}</Text>
                      <Button
                        kind="quiet"
                        label={t('Bekor qilish')}
                        loading={busy === `c${x.booking_id}`}
                        onPress={() => confirm(t('Yozilish bekor qilinsinmi?'), x.title, t('Bekor qilish'), () => act(`c${x.booking_id}`, () => mock.cancel(x.booking_id), t('Bekor qilindi')))}
                      />
                    </View>
                  ) : null}
                </Card>
              ))}
            </Section>
          ) : null}

          <Section title={t('Yozilish')}>
            {open.length ? (
              open.map((s) => <OpenCard key={s.id} s={s} busy={busy === `b${s.id}`} onBook={() => act(`b${s.id}`, () => mock.book(s.id, sid), t('Yozildingiz'))} />)
            ) : (
              <Empty icon="calendar" title={t('Hozircha ochiq mock yo‘q')} text={t('Markaz yangi mock kunini ochganda shu yerda ko‘rinadi.')} />
            )}
          </Section>
        </>
      )}
      {slotFor ? (
        <SlotSheet
          exam={slotFor}
          studentId={sid}
          onClose={() => setSlotFor(null)}
          onDone={(text) => {
            setSlotFor(null);
            haptic.success();
            notify(text, 'ok');
            q.reload();
          }}
        />
      ) : null}
    </Screen>
  );
}

function SumCell({ value, label, color, line }: { value: string; label: string; color?: string; line?: boolean }) {
  const a = useAccent();
  return (
    <View style={[styles.sum, line && { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: C.line }]}>
      <Text style={[T.num, { fontSize: 24, color: color ?? a.deep }]} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <Text style={[T.tiny, { textAlign: 'center' }]} numberOfLines={2}>{label}</Text>
    </View>
  );
}

function ResultCard({ x }: { x: MyExam }) {
  const body = (
    <Card>
      <View style={styles.rowTop}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={T.head} numberOfLines={1}>{x.title}</Text>
          <Text style={T.small}>{when(x.starts_at)}</Text>
        </View>
        {x.published && x.result ? (
          <View style={{ alignItems: 'center', gap: 2 }}>
            <BandBox v={x.result.overall} big />
            <Text style={T.tiny}>OVERALL</Text>
          </View>
        ) : null}
        {x.published ? <Icon name="chevronRight" size={15} color={C.ink3} /> : null}
      </View>
      {x.published && x.result ? (
        <SkillBands r={x.result} />
      ) : (
        x.submitted === false ? (
          <Pill tone="none" icon="absent" label={t('Imtihonga kelmagan')} />
        ) : <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon name="pending" size={16} color={C.warn} />
          <Text style={[T.sub, { flex: 1 }]}>{x.results_at ? `${t('Natija e’lon qilinadi')}: ${when(x.results_at)}` : t('Ishlar tekshirilmoqda')}</Text>
        </View>
      )}
    </Card>
  );
  if (!x.published) return body;
  return (
    <Tap onPress={() => router.push(`/exams/${x.booking_id}`)} accessibilityRole="button" accessibilityLabel={`${x.title}, ${band(x.result?.overall)}`}>
      {body}
    </Tap>
  );
}

function OpenCard({ s, busy, onBook }: { s: OpenSession; busy: boolean; onBook: () => void }) {
  const full = s.left <= 0;
  return (
    <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
      <DayTile iso={s.starts_at} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={T.head} numberOfLines={1}>{s.title}</Text>
        <Text style={T.small}>
          {tk(s.starts_at).week}, {tk(s.starts_at).time} · {full ? t('joy qolmagan') : `${s.left} ${t('ta joy')}`} · {s.price ? `${s.price.toLocaleString('ru-RU').replace(/,/g, ' ')} so‘m` : t('bepul')}
        </Text>
      </View>
      <Button label={t('Yozilish')} disabled={full} loading={busy} onPress={onBook} />
    </Card>
  );
}

function SlotSheet({ exam, studentId, onClose, onDone }: { exam: MyExam; studentId?: number | string; onClose: () => void; onDone: (text: string) => void }) {
  const a = useAccent();
  const q = useLoad(() => mock.slots(studentId), [studentId]);
  const [busy, setBusy] = useState<number | 'x' | null>(null);
  const days = useMemo(() => {
    const m = new Map<string, Slot[]>();
    for (const s of q.data ?? []) m.set(tk(s.starts_at).key, [...(m.get(tk(s.starts_at).key) ?? []), s]);
    return [...m.values()];
  }, [q.data]);
  const pick = async (slot: Slot) => {
    haptic.tap();
    setBusy(slot.id);
    try {
      await mock.bookSpeaking(slot.id, exam.booking_id);
      onDone(`Speaking: ${when(slot.starts_at)}`);
    } catch (e) {
      notify(e instanceof Error ? e.message : t('Xatolik'), 'bad');
      q.reload();
    } finally {
      setBusy(null);
    }
  };
  return (
    <Sheet open title={t('Speaking vaqti')} onClose={onClose}>
      {q.loading ? (
        <Skeleton h={120} />
      ) : !days.length ? (
        <Text style={[T.sub, { textAlign: 'center', paddingVertical: S.xl }]}>{t('Bo‘sh speaking vaqti yo‘q. Markaz yangi vaqt qo‘shganda shu yerda chiqadi.')}</Text>
      ) : (
        days.map((list) => (
          <View key={list[0].id} style={{ gap: S.sm }}>
            <Text style={[T.head, { fontSize: 15 }]}>{tk(list[0].starts_at).week}, {tk(list[0].starts_at).day}</Text>
            <View style={styles.slots}>
              {list.map((s) => (
                <Pressable
                  key={s.id}
                  disabled={busy !== null}
                  onPress={() => pick(s)}
                  accessibilityRole="button"
                  accessibilityLabel={`${tk(s.starts_at).day} ${tk(s.starts_at).time}`}
                  style={({ pressed }) => [styles.slot, { backgroundColor: a.soft, opacity: busy !== null && busy !== s.id ? 0.5 : pressed ? 0.7 : 1 }]}>
                  <Text style={[T.num, { fontSize: 16, color: a.deep }]}>{busy === s.id ? '…' : tk(s.starts_at).time}</Text>
                  {s.room ? <Text style={[T.tiny, { color: a.deep }]}>{s.room}</Text> : null}
                </Pressable>
              ))}
            </View>
          </View>
        ))
      )}
      {exam.speaking ? (
        <Button
          kind="danger"
          label={t('Speaking vaqtini bekor qilish')}
          loading={busy === 'x'}
          onPress={async () => {
            setBusy('x');
            try {
              await mock.cancelSpeaking(exam.speaking!.id);
              onDone(t('Speaking vaqti bekor qilindi'));
            } catch (e) {
              notify(e instanceof Error ? e.message : t('Xatolik'), 'bad');
            } finally {
              setBusy(null);
            }
          }}
        />
      ) : null}
    </Sheet>
  );
}

/* ----------------------------------------------------------------- result */

type Tab = MockSkill | 'speaking';

export function ExamResultScreen({ id }: { id: number }) {
  const q = useLoad(() => mock.exam(id), [id]);
  return (
    <Screen back title={t('Natija')} subtitle={q.data ? `${q.data.title} · ${when(q.data.starts_at)}` : undefined} refreshing={q.refreshing} onRefresh={q.refresh}>
      {q.loading ? <Loading /> : q.error && !q.data ? <ErrorBox message={q.error} onRetry={q.reload} /> : q.data ? <Result x={q.data} /> : null}
    </Screen>
  );
}

function Result({ x }: { x: ExamDetail }) {
  const a = useAccent();
  const [tab, setTab] = useState<Tab>('listening');
  const [only, setOnly] = useState<'wrong' | 'all'>('wrong');
  const r = x.result;
  const total = (s: MockSkill) => x.questions.filter((q) => q.skill === s).length;
  const wrong = (s: MockSkill) => x.questions.filter((q) => q.skill === s && !q.ok).length;
  const qs = x.questions.filter((q) => q.skill === tab && (only === 'all' || !q.ok));
  const tiles: [string, number | null, number | null][] = [
    ['Listening', r.listening, r.listening_raw],
    ['Reading', r.reading, r.reading_raw],
    ['Writing', r.writing, null],
    ['Speaking', r.speaking, null],
  ];

  return (
    <>
      <Card>
        <Text style={[T.tiny, { letterSpacing: 0.6 }]}>OVERALL BAND</Text>
        <Text style={[T.num, { fontSize: 52, lineHeight: 58, color: a.deep }]}>{band(r.overall)}</Text>
        <Text style={T.sub} numberOfLines={1}>{x.name}</Text>
        <View style={{ flexDirection: 'row', gap: S.sm }}>
          {tiles.map(([k, v, raw]) => (
            <View key={k} style={styles.tile}>
              <BandBox v={v} />
              <Text style={[T.tiny, { fontSize: 11 }]} numberOfLines={1}>{k}</Text>
              <Text style={[T.tiny, { fontWeight: '500' }]}>{raw !== null ? `${raw}/40` : ' '}</Text>
            </View>
          ))}
        </View>
      </Card>

      <Segmented<Tab>
        value={tab}
        onChange={setTab}
        items={[
          { key: 'listening', label: 'Listening' },
          { key: 'reading', label: 'Reading' },
          { key: 'writing', label: 'Writing' },
          { key: 'speaking', label: 'Speaking' },
        ]}
      />

      {tab === 'listening' || tab === 'reading' ? (
        <>
          <Chips<'wrong' | 'all'> value={only} onChange={setOnly} items={[{ key: 'wrong', label: `${t('Xatolar')} · ${wrong(tab)}` }, { key: 'all', label: `${t('Hammasi')} · ${total(tab)}` }]} />
          {!qs.length ? (
            <Empty icon="checkAll" title={only === 'wrong' ? t('Xato yo‘q') : t('Savollar yo‘q')} text={only === 'wrong' ? t('Bu bo‘limdagi hamma javob to‘g‘ri.') : undefined} />
          ) : (
            <Review x={x} skill={tab} qs={qs} />
          )}
        </>
      ) : null}

      {tab === 'writing' ? x.writing.map((w) => <WritingCard key={w.task} w={w} />) : null}

      {tab === 'speaking' ? (
        x.speaking?.score ? (
          <Card>
            <View style={styles.rowTop}>
              <Text style={[T.sub, { flex: 1 }]}>{when(x.speaking.at)}</Text>
              <BandBox v={x.speaking.score.band} />
            </View>
            <Criteria items={[['Fluency & Coherence', x.speaking.score.fc], ['Lexical Resource', x.speaking.score.lr], ['Grammar', x.speaking.score.gra], ['Pronunciation', x.speaking.score.p]]} />
            {x.speaking.score.feedback ? <Feedback text={x.speaking.score.feedback} /> : null}
          </Card>
        ) : (
          <Empty icon="mic" title={t('Speaking natijasi yo‘q')} />
        )
      ) : null}
    </>
  );
}

/* -------------------------------------------------------- question review */

const optText = (opts: Option[] | undefined, key: string) => {
  const txt = opts?.find((o) => o.key === key)?.text;
  return txt && txt.trim().toUpperCase() !== key.toUpperCase() ? txt : undefined;
};
const withText = (opts: Option[] | undefined, key: string) => {
  const txt = optText(opts, key);
  return txt ? `${key} — ${txt}` : key;
};
const meaningful = (opts: Option[]) => opts.some((o) => o.text.trim().toUpperCase() !== o.key.toUpperCase());

/** The questions of one skill, grouped as on the paper, each with its text, options and both answers. */
function Review({ x, skill, qs }: { x: ExamDetail; skill: MockSkill; qs: Question[] }) {
  const blocks = x.parts
    .filter((p) => p.skill === skill)
    .map((p) => ({ p, groups: x.groups.map((g, gi) => ({ g, items: qs.filter((q) => q.g === gi) })).filter(({ g, items }) => g.part === p.part && items.length) }))
    .filter((b) => b.groups.length);
  return (
    <>
      {blocks.map(({ p, groups }) => (
        <View key={p.part} style={{ gap: S.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: S.sm, paddingHorizontal: 2 }}>
            <Text style={T.title}>{skill === 'reading' ? `Passage ${p.part}` : `Part ${p.part}`}</Text>
            {p.title && !/^(part|passage|section)\s*\d+$/i.test(p.title.trim()) ? <Text style={[T.small, { flex: 1 }]} numberOfLines={1}>{p.title}</Text> : null}
          </View>
          {p.passage ? <Passage text={p.passage} /> : null}
          {groups.map(({ g, items }) => <GroupReview key={g.from} g={g} items={items} />)}
        </View>
      ))}
    </>
  );
}

function Passage({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Card>
      <Pressable onPress={() => setOpen((o) => !o)} accessibilityRole="button" accessibilityState={{ expanded: open }} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Icon name="book" size={16} color={C.ink2} />
        <Text style={[T.body, { flex: 1, fontWeight: '600', fontSize: 15, color: C.ink2 }]}>{t('Matnni ko‘rish')}</Text>
        <Icon name="chevronRight" size={13} color={C.ink3} style={{ transform: [{ rotate: open ? '90deg' : '0deg' }] }} />
      </Pressable>
      {open ? <Text style={styles.passage}>{text}</Text> : null}
    </Card>
  );
}

function GroupReview({ g, items }: { g: QGroup; items: Question[] }) {
  const a = useAccent();
  const multi = g.type === 'mcq_multi';
  const shared = g.options.length > 0 && !multi && meaningful(g.options);
  return (
    <Card>
      <View style={{ gap: 4 }}>
        <Text style={[T.tiny, { color: a.deep, fontWeight: '800', fontSize: 12, letterSpacing: 0.5 }]}>
          {t('Savollar').toUpperCase()} {g.from === g.to ? g.from : `${g.from}–${g.to}`}
        </Text>
        {g.instructions ? <Text style={[T.sub, { fontSize: 14, lineHeight: 20 }]}>{g.instructions}</Text> : null}
        {g.word_limit && !g.instructions.toLowerCase().includes(g.word_limit.toLowerCase()) ? <Text style={[T.small, { fontWeight: '700' }]}>{g.word_limit}</Text> : null}
      </View>
      {g.image ? <Image source={{ uri: mediaUrl(g.image) }} style={styles.taskImg} contentFit="contain" /> : null}
      {shared ? (
        <View style={styles.optBox}>
          {g.options.map((o) => (
            <Text key={o.key} style={[T.body, { fontSize: 14, lineHeight: 20 }]}>
              <Text style={{ fontWeight: '800', color: a.deep }}>{o.key}  </Text>
              {o.text}
            </Text>
          ))}
        </View>
      ) : null}
      {multi ? (
        <MultiReview g={g} items={items} />
      ) : (
        <View>
          {items.map((q, i) => <QuestionRow key={q.n} q={q} opts={q.options ?? g.options} last={i === items.length - 1} />)}
        </View>
      )}
    </Card>
  );
}

function NumBadge({ n, ok }: { n: number | string; ok: boolean }) {
  return (
    <View style={[styles.num, { backgroundColor: ok ? C.presentSoft : C.absentSoft }]}>
      <Text style={[T.num, { fontSize: 13, color: ok ? C.present : C.absent }]}>{n}</Text>
    </View>
  );
}

function OptionLine({ o, right, mine }: { o: Option; right: boolean; mine: boolean }) {
  const fg = right ? C.present : mine ? C.absent : C.ink2;
  return (
    <View style={[styles.optLine, { backgroundColor: right ? C.presentSoft : mine ? C.absentSoft : 'transparent' }]}>
      <Text style={[T.body, { fontWeight: '800', color: fg, fontSize: 15 }]}>{o.key}</Text>
      <Text style={[T.body, { flex: 1, color: fg, fontSize: 15 }, mine && !right && { textDecorationLine: 'line-through' }]}>{o.text}</Text>
      {right ? <Icon name="check" size={15} color={C.present} weight="bold" /> : mine ? <Icon name="close" size={15} color={C.absent} weight="bold" /> : null}
    </View>
  );
}

function QuestionRow({ q, opts, last }: { q: Question; opts?: Option[]; last: boolean }) {
  const { role } = useAuth();
  const mineLabel = role === 'teacher' ? t('O‘quvchi javobi') : t('Sizning javobingiz');
  return (
    <View style={[styles.qRow, !last && styles.line]}>
      <NumBadge n={q.n} ok={q.ok} />
      <View style={{ flex: 1, gap: S.sm }}>
        {q.text ? <Text style={T.body}>{q.text}</Text> : null}
        {q.options?.length ? (
          <View style={{ gap: 4 }}>
            {q.options.map((o) => <OptionLine key={o.key} o={o} right={o.key === q.correct} mine={o.key === q.given} />)}
            {!q.given ? <Text style={[T.small, { fontStyle: 'italic', color: C.none }]}>{t('javob berilmagan')}</Text> : null}
          </View>
        ) : (
          <View style={{ gap: 2 }}>
            <Text style={[T.body, { fontSize: 15 }]}>
              <Text style={{ color: C.ink3 }}>{mineLabel}: </Text>
              {q.given ? (
                <Text style={[{ fontWeight: '700', color: q.ok ? C.present : C.absent }, !q.ok && { textDecorationLine: 'line-through' }]}>{withText(opts, q.given)}</Text>
              ) : (
                <Text style={{ fontStyle: 'italic', color: C.none }}>{t('javob berilmagan')}</Text>
              )}
            </Text>
            {q.ok ? null : (
              <Text style={[T.body, { fontSize: 15 }]}>
                <Text style={{ color: C.ink3 }}>{t('To‘g‘ri javob')}: </Text>
                <Text style={{ fontWeight: '800', color: C.present }}>{withText(opts, q.correct)}</Text>
              </Text>
            )}
          </View>
        )}
      </View>
    </View>
  );
}

/** "Choose TWO letters": one stem, one option list, the right letters and the chosen ones marked. */
function MultiReview({ g, items }: { g: QGroup; items: Question[] }) {
  const right = (items[0]?.correct || '').split(/,\s*/).filter(Boolean);
  const mine = (items[0]?.given || '').split(/,\s*/).filter(Boolean);
  const okN = items.filter((q) => q.ok).length;
  return (
    <View style={{ gap: S.sm }}>
      <View style={styles.qRow}>
        <NumBadge n={g.from === g.to ? g.from : `${g.from}–${g.to}`} ok={okN === items.length} />
        <Text style={[T.body, { flex: 1 }]}>{items[0]?.text}</Text>
      </View>
      <View style={{ gap: 4 }}>
        {g.options.map((o) => <OptionLine key={o.key} o={o} right={right.includes(o.key)} mine={mine.includes(o.key)} />)}
      </View>
      <Text style={[T.small, { fontWeight: '700' }]}>{okN}/{items.length} {t('to‘g‘ri')}{mine.length ? '' : ` · ${t('javob berilmagan')}`}</Text>
    </View>
  );
}

function WritingCard({ w }: { w: ExamDetail['writing'][number] }) {
  const [open, setOpen] = useState(false);
  const short = w.words < w.min_words;
  return (
    <Section title={`Task ${w.task}`} action={w.score ? <BandBox v={w.score.band} /> : undefined}>
      <Card>
        <Pressable onPress={() => setOpen((o) => !o)} accessibilityRole="button" accessibilityState={{ expanded: open }} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon name={open ? 'chevronLeft' : 'chevronRight'} size={13} color={C.ink2} style={{ transform: [{ rotate: open ? '-90deg' : '0deg' }] }} />
          <Text style={[T.body, { fontWeight: '600', fontSize: 15, color: C.ink2 }]}>{t('Topshiriq')}</Text>
        </Pressable>
        {open ? (
          <>
            <Text style={T.body}>{w.prompt}</Text>
            {w.image ? <Image source={{ uri: mediaUrl(w.image) }} style={styles.taskImg} contentFit="contain" /> : null}
          </>
        ) : null}
        <Text style={[T.small, { color: short ? C.warn : C.ink3, fontWeight: '700' }]}>
          {w.words} {t('so‘z')}{short ? ` · ${t('kamida')} ${w.min_words}` : ''}
        </Text>
        <View style={styles.script}>
          {w.answer ? <Text style={styles.scriptText}>{w.answer}</Text> : <Text style={[styles.scriptText, { color: C.none, fontStyle: 'italic' }]}>{t('Yozilmagan')}</Text>}
        </View>
        {w.score ? (
          <>
            <Criteria items={[[w.task === 1 ? 'Task Achievement' : 'Task Response', w.score.ta], ['Coherence & Cohesion', w.score.cc], ['Lexical Resource', w.score.lr], ['Grammar', w.score.gra]]} />
            {w.score.feedback ? <Feedback text={w.score.feedback} /> : null}
          </>
        ) : null}
      </Card>
    </Section>
  );
}

function Criteria({ items }: { items: [string, number][] }) {
  return (
    <View style={styles.criteria}>
      {items.map(([k, v]) => (
        <View key={k} style={styles.criterion}>
          <Text style={[T.small, { flex: 1, color: C.ink2, fontWeight: '600' }]}>{k}</Text>
          <Text style={[T.num, { fontSize: 17 }]}>{Number(v).toFixed(1)}</Text>
        </View>
      ))}
    </View>
  );
}

function Feedback({ text }: { text: string }) {
  const a = useAccent();
  return (
    <View style={[styles.feedback, { backgroundColor: a.soft }]}>
      <Text style={[T.tiny, { color: a.deep, fontWeight: '800', letterSpacing: 0.5 }]}>{t('USTOZ IZOHI')}</Text>
      <Text style={T.body}>{text}</Text>
    </View>
  );
}

/* --------------------------------------------------------------- journals */

/** A student's or parent's own mocks, under the journal. */
export function LearnerMocks({ studentId, tick = 0 }: { studentId?: number | string; tick?: number }) {
  const q = useLoad(() => mock.my(studentId), [studentId, tick]);
  const done = (q.data ?? []).filter((x) => x.status === 'finished' && x.submitted !== false);
  if (!done.length) return null;
  return (
    <Section title="IELTS mock">
      {done.slice(0, 6).map((x) => <ResultCard key={x.booking_id} x={x} />)}
    </Section>
  );
}

const MIN_BANDS = ['all', '5.5', '6', '6.5', '7'] as const;
type MinBand = (typeof MIN_BANDS)[number];

/** A teacher's group mocks for the month, filterable by overall band. */
export function GroupMocks({ rows }: { rows: { student: { id: number; first_name: string; last_name: string }; mocks?: MockMark[] }[] }) {
  const [min, setMin] = useState<MinBand>('all');
  const all = rows.flatMap((r) => (r.mocks ?? []).map((m) => ({ r, m })));
  if (!all.length) return null;
  const list = all.filter(({ m }) => min === 'all' || (m.overall !== null && m.overall >= Number(min))).sort((x, y) => (y.m.overall ?? -1) - (x.m.overall ?? -1));
  return (
    <Section title="IELTS mock">
      <Chips<MinBand> value={min} onChange={setMin} items={MIN_BANDS.map((k) => ({ key: k, label: k === 'all' ? `${t('Hammasi')} · ${all.length}` : `${k}+` }))} />
      {!list.length ? (
        <Empty icon="quiz" title={t('Bu bandga yetganlar yo‘q')} />
      ) : (
        <Card pad={0} style={{ paddingHorizontal: S.lg, gap: 0 }}>
          {list.map(({ r, m }, i) => (
            <Pressable
              key={m.booking_id}
              onPress={() => router.push(`/exams/${m.booking_id}`)}
              accessibilityRole="button"
              style={({ pressed }) => [{ paddingVertical: S.md, gap: S.sm }, i < list.length - 1 && styles.line, pressed && { opacity: 0.6 }]}>
              <View style={styles.rowTop}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={T.head} numberOfLines={1}>{r.student.first_name} {r.student.last_name}</Text>
                  <Text style={T.small} numberOfLines={1}>
                    {tk(`${m.date}T00:00:00+05:00`).day} · {m.title}
                    {m.published ? '' : ` · ${t('e’lon qilinmagan')}`}
                  </Text>
                </View>
                <BandBox v={m.overall} big />
              </View>
              <SkillBands r={m} />
            </Pressable>
          ))}
        </Card>
      )}
    </Section>
  );
}

const styles = StyleSheet.create({
  sum: { flex: 1, alignItems: 'center', gap: 2, paddingHorizontal: S.xs },
  band: { minWidth: 40, height: 30, paddingHorizontal: 8, borderRadius: R.sm, alignItems: 'center', justifyContent: 'center' },
  bandBig: { minWidth: 64, height: 54, borderRadius: 16 },
  skills: { flexDirection: 'row', flexWrap: 'wrap', gap: S.md },
  skill: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  day: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: S.md },
  speak: { flexDirection: 'row', alignItems: 'center', gap: S.md, padding: S.md, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.7)' },
  slots: { flexDirection: 'row', flexWrap: 'wrap', gap: S.sm },
  slot: { width: 84, height: 50, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  tile: { flex: 1, alignItems: 'center', gap: 4, paddingVertical: S.sm, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.75)' },
  line: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  taskImg: { width: '100%', aspectRatio: 4 / 3, borderRadius: R.sm, backgroundColor: '#fff' },
  script: { padding: S.lg, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.85)' },
  scriptText: { fontSize: 17, lineHeight: 27, color: C.ink, fontFamily: Platform.select({ ios: 'Georgia', default: 'serif' }) },
  criteria: { flexDirection: 'row', flexWrap: 'wrap', gap: S.sm },
  criterion: { flexBasis: '48%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: S.sm, paddingHorizontal: S.md, paddingVertical: S.sm, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.75)' },
  feedback: { padding: S.md, borderRadius: 16, gap: 4 },
  passage: { fontSize: 16, lineHeight: 26, color: C.ink, fontFamily: Platform.select({ ios: 'Georgia', default: 'serif' }) },
  optBox: { gap: 4, padding: S.md, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.7)' },
  num: { minWidth: 28, height: 28, paddingHorizontal: 6, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  optLine: { flexDirection: 'row', alignItems: 'flex-start', gap: S.sm, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10 },
  qRow: { flexDirection: 'row', alignItems: 'flex-start', gap: S.md, paddingVertical: S.md },
});
