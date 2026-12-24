import { useEffect, useMemo, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeIn, FadeInDown, FadeInRight, ZoomIn } from 'react-native-reanimated';
import { lms, mediaUrl, SKILL_LABEL, type PlayExercise, type PlayTask } from '@/lib/lms';
import { useLoad } from '@/lib/use-load';
import { AudioBar, isAnswered, Speaking, stepsOf, stepView, TaskBody, TaskMedia, Writing, type Answers, type St, type Step } from '@/features/learn/Player';
import { notify, useLearner } from '@/features/learn/shared';
import { play, warmSounds } from '@/lib/sound';
import { Icon } from '@/ui/Icon';
import { ErrorBox, haptic, Loading } from '@/ui/kit';
import { C, R, S, T } from '@/ui/theme';
import { t as tr } from '@/lib/i18n';

type Outcome = 'ok' | 'bad' | 'sent';
type Run = { answers: Answers; results: Record<string, boolean> };

const HINT: Record<PlayTask['type'], string> = {
  mcq_single: 'To‘g‘ri javobni tanlang.',
  mcq_multi: 'To‘g‘ri javoblarni tanlang.',
  tfng: 'Gap matnga mos keladimi? True, False yoki Not given.',
  gap_fill: 'Bo‘sh joylarni to‘ldiring.',
  short_answer: 'Savollarga qisqa javob yozing.',
  drag_words: 'Berilgan so‘zlar bilan bo‘sh joylarni to‘ldiring.',
  matching: 'Har bir bandga mos variantni tanlang.',
  ordering: 'Bo‘laklarni to‘g‘ri tartibda joylashtiring.',
  image_label: 'Rasmdagi belgilarga nom bering.',
  writing: 'Matn yozing va ustozga yuboring.',
  speaking: 'Javobingizni ovoz bilan yuboring.',
};
/** Seed data sometimes stores the raw type key as the title. */
const titleOf = (t: PlayTask) => (t.title && t.title !== t.type ? t.title : '');

/** One exercise, one question per screen: answer, check, see the verdict, go on. Parents and teachers look read-only. */
export default function ExerciseRunner() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const learner = useLearner();
  const q = useLoad(() => lms.exercise(Number(id), learner.studentId), [id, learner.studentId], 10 * 60_000);
  const e = q.data;
  const insets = useSafeAreaInsets();

  if (!e)
    return (
      <View style={[styles.root, { paddingTop: insets.top + S.md }]}>
        <TopBar title={tr('Mashq')} />
        <View style={{ padding: S.lg }}>{q.loading ? <Loading /> : <ErrorBox message={q.error || tr('Topilmadi')} onRetry={q.reload} />}</View>
      </View>
    );
  return <Runner key={e.id} e={e} readOnly={!learner.isStudent} />;
}

const close = (unitId?: number) => (router.canGoBack() ? router.back() : router.replace((unitId ? `/learn/unit/${unitId}` : '/learn') as never));

function TopBar({ title, sub, idx, tasks, outcomes, unitId }: { title: string; sub?: string; idx?: number; tasks?: Step[]; outcomes?: Record<string, Outcome>; unitId?: number }) {
  return (
    <View style={styles.top}>
      <View style={styles.topRow}>
        <Pressable onPress={() => close(unitId)} hitSlop={10} accessibilityRole="button" accessibilityLabel={tr('Yopish')} style={({ pressed }) => [styles.x, pressed && { opacity: 0.6 }]}>
          <Icon name="close" size={18} color={C.ink2} />
        </Pressable>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={[T.head, { fontSize: 15.5 }]} numberOfLines={1}>{title}</Text>
          {sub ? <Text style={T.tiny} numberOfLines={1}>{sub}</Text> : null}
        </View>
        <Text style={[T.num, styles.count]}>{tasks && idx !== undefined ? `${Math.min(idx + 1, tasks.length)}/${tasks.length}` : ''}</Text>
      </View>
      {tasks ? (
        <View style={[styles.bars, tasks.length > 18 && { gap: 2 }]}>
          {tasks.map((t, i) => {
            const o = outcomes?.[t.id];
            const bg = o === 'ok' ? C.present : o === 'bad' ? C.absent : o === 'sent' ? C.warn : i === idx ? C.ink : 'rgba(14,21,48,0.1)';
            return <View key={t.id} style={[styles.bar, { backgroundColor: bg }]} />;
          })}
        </View>
      ) : null}
    </View>
  );
}

function Runner({ e, readOnly }: { e: PlayExercise; readOnly: boolean }) {
  const insets = useSafeAreaInsets();
  const tasks = e.tasks;
  const steps = useMemo(() => stepsOf(e.tasks), [e.tasks]);
  const [idx, setIdx] = useState(0);
  const [runs, setRuns] = useState<Record<number, Run>>({});
  const [outcomes, setOutcomes] = useState<Record<string, Outcome>>({});
  const [coins, setCoins] = useState(0);
  const [points, setPoints] = useState(0);
  const [coinsOn, setCoinsOn] = useState(false);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!readOnly) warmSounds('pick', 'correct', 'wrong', 'complete', 'coin');
  }, [readOnly]);

  const sub = `Unit ${e.unit.code} · ${SKILL_LABEL[e.skill]}`;
  const step = steps[idx];
  const task = step?.task;

  if (!tasks.length)
    return (
      <View style={[styles.root, { paddingTop: insets.top + S.md }]}>
        <TopBar title={e.title} sub={sub} unitId={e.unit.id} />
        <Text style={[T.sub, { textAlign: 'center', marginTop: S.x3 }]}>{tr('Bu mashqda hali topshiriq yo‘q')}</Text>
      </View>
    );

  if (done)
    return (
      <View style={[styles.root, { paddingTop: insets.top + S.md }]}>
        <TopBar title={e.title} sub={sub} idx={steps.length - 1} tasks={steps} outcomes={outcomes} unitId={e.unit.id} />
        <Result
          e={e}
          steps={steps}
          outcomes={outcomes}
          coins={coins}
          coinsOn={coinsOn}
          points={points}
          onBack={() => close(e.unit.id)}
          onRetry={() => {
            setRuns({});
            setOutcomes({});
            setCoins(0);
            setPoints(0);
            setIdx(0);
            setDone(false);
          }}
        />
      </View>
    );

  // Saved answers for a read-only look; a student starts each run clean.
  const saved: Run = readOnly
    ? {
        answers: Object.fromEntries(Object.entries(task.state).filter(([, s]) => s.answer !== null && s.answer !== undefined).map(([k, s]) => [k, s.answer])),
        results: Object.fromEntries(Object.entries(task.state).map(([k, s]) => [k, s.correct])),
      }
    : { answers: {}, results: {} };
  const run = runs[task.id] || saved;
  const checked = step.keys.every((k) => k in run.results);
  const answeredN = step.keys.filter((k) => isAnswered(task, run.answers, k)).length;
  const ready = !task.manual && answeredN === step.keys.length;
  const outcome = outcomes[step.id];
  const rightN = step.keys.filter((k) => run.results[k]).length;
  const last = idx === steps.length - 1;

  const set = (k: string, v: unknown) =>
    setRuns((r) => {
      const cur = r[task.id] || { answers: {}, results: {} };
      const results = { ...cur.results };
      delete results[k];
      return { ...r, [task.id]: { answers: { ...cur.answers, [k]: v }, results } };
    });
  const status = (k: string): St => (k in run.results ? (run.results[k] ? 'ok' : 'bad') : null);
  const locked = () => readOnly || checked;
  const view = stepView(step, run.answers, set, status, locked);

  const check = async () => {
    if (!ready || busy) return;
    setBusy(true);
    try {
      const sent = Object.fromEntries(step.keys.map((k) => [k, run.answers[k]]));
      const r = await lms.answer(task.id, sent);
      const ok = step.keys.every((k) => r.results[k]);
      setRuns((x) => ({ ...x, [task.id]: { answers: run.answers, results: { ...run.results, ...r.results } } }));
      setOutcomes((o) => ({ ...o, [step.id]: ok ? 'ok' : 'bad' }));
      setPoints((p) => p + step.keys.filter((k) => r.results[k]).length);
      setCoins((c) => c + (r.coins_earned || 0));
      setCoinsOn(r.coins_enabled);
      if (ok) haptic.success();
      else haptic.warn();
      play(ok ? 'correct' : 'wrong');
    } catch (err) {
      notify(err instanceof Error ? err.message : tr('Xatolik'), 'bad');
    } finally {
      setBusy(false);
    }
  };
  const next = () => {
    haptic.tap();
    if (last) setDone(true);
    else setIdx((i) => i + 1);
  };
  const retryTask = () => {
    haptic.tap();
    setRuns((r) => {
      const cur = r[task.id] || { answers: {}, results: {} };
      const answers = { ...cur.answers };
      const results = { ...cur.results };
      for (const k of step.keys) {
        delete answers[k];
        delete results[k];
      }
      return { ...r, [task.id]: { answers, results } };
    });
    setOutcomes((o) => {
      const n = { ...o };
      delete n[step.id];
      return n;
    });
  };

  const audio = mediaUrl(e.audio);
  const verdict = !readOnly && checked && !task.manual;
  const tint = verdict ? (outcome === 'ok' ? C.presentSoft : C.absentSoft) : '#fff';

  return (
    <KeyboardAvoidingView style={styles.root} behavior="padding">
      <View style={{ paddingTop: insets.top + S.md }}>
        <TopBar title={e.title} sub={sub} idx={idx} tasks={steps} outcomes={outcomes} unitId={e.unit.id} />
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: S.lg, paddingBottom: 140, gap: S.lg }}>
        <Animated.View key={step.id} entering={FadeInRight.duration(220)} style={{ gap: S.lg }}>
          <View style={{ gap: 4 }}>
            <Text style={styles.kicker}>{step.one !== null ? tr('{n}-savol', { n: idx + 1 }) : tr('{n}-topshiriq', { n: idx + 1 })} · {tr(task.type_label)}</Text>
            <Text style={styles.h1}>{task.instructions || titleOf(task) || e.instructions || tr(HINT[task.type])}</Text>
            {task.instructions && titleOf(task) ? <Text style={T.sub}>{titleOf(task)}</Text> : null}
          </View>
          {audio ? <AudioBar uri={audio} label={tr('Mashq audiosi')} /> : null}
          {/* A split question goes first, the text under it: the student reads it once and keeps the question in view. */}
          {e.passage && step.one === null ? <Text style={styles.passage}>{e.passage}</Text> : null}
          <TaskMedia task={task} />
          {task.type === 'writing' ? (
            <Writing task={task} readOnly={readOnly} accent={C.ink} onSent={() => setOutcomes((o) => ({ ...o, [step.id]: 'sent' }))} />
          ) : task.type === 'speaking' ? (
            <Speaking task={task} />
          ) : (
            <TaskBody task={task} {...view} accent={C.ink} />
          )}
          {e.passage && step.one !== null ? (
            <View style={{ gap: S.xs }}>
              <Text style={styles.kicker}>{tr('Matn')}</Text>
              <Text style={styles.passage}>{e.passage}</Text>
            </View>
          ) : null}
        </Animated.View>
      </ScrollView>

      <View style={[styles.foot, { backgroundColor: tint, paddingBottom: Math.max(insets.bottom, S.lg) }]}>
        {readOnly ? (
          <>
            <Text style={[T.small, { flex: 1 }]} numberOfLines={2}>{tr('Ko‘rish: o‘quvchining javoblari')}</Text>
            {idx > 0 ? <FootBtn label={tr('Oldingi')} kind="ghost" onPress={() => setIdx((i) => i - 1)} /> : null}
            <FootBtn label={last ? tr('Yopish') : tr('Keyingi')} icon={last ? undefined : 'chevronRight'} onPress={() => (last ? close(e.unit.id) : setIdx((i) => i + 1))} />
          </>
        ) : verdict ? (
          <>
            <Animated.View entering={ZoomIn.duration(200)} style={[styles.badge, { backgroundColor: outcome === 'ok' ? C.present : C.absent }]}>
              <Icon name={outcome === 'ok' ? 'check' : 'close'} size={18} color="#fff" weight="bold" />
            </Animated.View>
            <Animated.View entering={FadeInDown.duration(200)} style={{ flex: 1, minWidth: 0 }}>
              <Text style={[styles.verdict, { color: outcome === 'ok' ? C.present : C.absent }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{outcome === 'ok' ? tr('To‘g‘ri javob!') : tr('Noto‘g‘ri javob')}</Text>
              {outcome !== 'ok' ? <Text style={[T.tiny, { color: C.absent }]}>{tr('{a} / {b} to‘g‘ri', { a: rightN, b: step.keys.length })}</Text> : null}
            </Animated.View>
            {outcome !== 'ok' ? (
              <Pressable onPress={retryTask} accessibilityRole="button" accessibilityLabel={tr('Qayta urinish')} style={({ pressed }) => [styles.retry, pressed && { transform: [{ scale: 0.94 }] }]}>
                <Icon name="refresh" size={18} color={C.absent} />
              </Pressable>
            ) : null}
            <FootBtn label={last ? tr('Natija') : tr('Keyingi')} icon="chevronRight" color={outcome === 'ok' ? C.present : C.absent} onPress={next} />
          </>
        ) : task.manual ? (
          <>
            <Text style={[T.small, { flex: 1 }]} numberOfLines={2}>{outcome === 'sent' ? tr('Yuborildi, ustoz baholaydi') : tr('Ustoz tekshiradi')}</Text>
            <FootBtn label={last ? tr('Natija') : tr('Keyingi')} icon="chevronRight" onPress={next} />
          </>
        ) : (
          <>
            <Text style={[T.small, { flex: 1 }]}>{tr('{a} / {b} ta javob', { a: answeredN, b: step.keys.length })}</Text>
            <FootBtn label={tr('Tekshirish')} disabled={!ready} busy={busy} onPress={check} />
          </>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

function FootBtn({ label, onPress, disabled, busy, icon, color = C.ink, kind }: { label: string; onPress: () => void; disabled?: boolean; busy?: boolean; icon?: 'chevronRight'; color?: string; kind?: 'ghost' }) {
  const ghost = kind === 'ghost';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || busy}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [styles.btn, { backgroundColor: ghost ? 'rgba(14,21,48,0.06)' : disabled ? 'rgba(14,21,48,0.08)' : color }, pressed && { transform: [{ scale: 0.96 }] }]}>
      {busy ? <ActivityIndicator size="small" color="#fff" /> : null}
      <Text style={[styles.btnText, { color: ghost ? C.ink : disabled ? C.ink3 : '#fff' }]}>{label}</Text>
      {icon && !busy ? <Icon name={icon} size={16} color={ghost ? C.ink : '#fff'} /> : null}
    </Pressable>
  );
}

/* ------------------------------------------------------------------ result */

function Result({ e, steps, outcomes, coins, coinsOn, points, onBack, onRetry }: { e: PlayExercise; steps: Step[]; outcomes: Record<string, Outcome>; coins: number; coinsOn: boolean; points: number; onBack: () => void; onRetry: () => void }) {
  const insets = useSafeAreaInsets();
  // Counted per question; the list below shows each task, green only when all its questions were right.
  const graded = steps.filter((s) => !s.task.manual);
  const right = graded.filter((s) => outcomes[s.id] === 'ok').length;
  const taskOk = (t: PlayTask) => steps.filter((s) => s.task.id === t.id).every((s) => outcomes[s.id] === 'ok');
  const pct = graded.length ? Math.round((right / graded.length) * 100) : 100;
  const cheer = pct >= 60;
  useEffect(() => {
    // The fanfare is for a result worth one; below that, a quiet sound.
    play(cheer ? 'complete' : 'pick');
    // Coins are heard after the chime, as the number appears.
    const id = coins > 0 ? setTimeout(() => play('coin'), 1150) : undefined;
    return () => clearTimeout(id);
  }, [coins, cheer]);
  const medal = pct === 100 ? ['#FFE27A', '#F2B705', '#B87A00'] : pct >= 60 ? ['#F1F3F8', '#B9C0D0', '#7C8499'] : ['#F7C59A', '#D9823F', '#9A4F17'];
  const head = pct === 100 ? tr('Ajoyib!') : pct >= 80 ? tr('Zo‘r natija!') : pct >= 60 ? tr('Yaxshi!') : tr('Yana urinib ko‘ring');

  return (
    <ScrollView contentContainerStyle={{ padding: S.lg, paddingBottom: insets.bottom + S.xxl, gap: S.lg }}>
      <Animated.View entering={FadeInDown.duration(260)} style={styles.card}>
        <Animated.View entering={ZoomIn.delay(80).springify().damping(14)} style={{ alignItems: 'center' }}>
          <LinearGradient colors={medal as [string, string, string]} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={styles.medal}>
            <Icon name="trophy" size={52} color="#fff" />
          </LinearGradient>
        </Animated.View>
        <Text style={styles.headline}>{head}</Text>
        <View style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={[T.num, { fontSize: 15 }]}>{pct}%</Text>
            <Text style={[T.num, { fontSize: 15, color: C.ink3 }]}>{right} / {graded.length}</Text>
          </View>
          <View style={styles.track}>
            <Animated.View entering={FadeIn.delay(200)} style={[styles.fill, { width: `${pct}%`, backgroundColor: pct >= 60 ? C.present : C.absent }]} />
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: S.sm }}>
          {coinsOn ? (
            <View style={[styles.tile, { backgroundColor: '#FFF4D1' }]}>
              <Icon name="coin" size={22} color="#D98A00" />
              <Text style={[T.num, { fontSize: 18 }]}>+{Number(coins.toFixed(2))}</Text>
              <Text style={T.small}>{tr('coin')}</Text>
            </View>
          ) : null}
          <View style={[styles.tile, { backgroundColor: '#F1F3F9' }]}>
            <Icon name="star" size={22} color="#F2B705" />
            <Text style={[T.num, { fontSize: 18 }]}>{points}</Text>
            <Text style={T.small}>{tr('ball')}</Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: S.sm }}>
          <Pressable onPress={onBack} accessibilityRole="button" style={({ pressed }) => [styles.rBtn, { backgroundColor: '#F1F3F9' }, pressed && { transform: [{ scale: 0.97 }] }]}>
            <Text style={[styles.btnText, { color: C.ink }]}>{tr('Unitga qaytish')}</Text>
          </Pressable>
          <Pressable onPress={onRetry} accessibilityRole="button" style={({ pressed }) => [styles.rBtn, { backgroundColor: '#FFD43B' }, pressed && { transform: [{ scale: 0.97 }] }]}>
            <Icon name="refresh" size={16} color={C.ink} />
            <Text style={[styles.btnText, { color: C.ink }]}>{tr('Qayta ishlash')}</Text>
          </Pressable>
        </View>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(120).duration(260)} style={[styles.card, { gap: S.sm }]}>
        <Text style={[T.head, { marginBottom: 4 }]}>{tr('Natijangiz {a} / {b}', { a: right, b: graded.length })}</Text>
        {e.tasks.map((t, i) => {
          const ok = taskOk(t);
          return (
            <View key={t.id} style={styles.qRow}>
              <View style={styles.qNum}><Text style={[T.num, { fontSize: 13, color: C.ink2 }]}>{i + 1}</Text></View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[T.body, { fontSize: 15, fontWeight: '600' }]} numberOfLines={1}>{titleOf(t) || tr('{n}-topshiriq', { n: i + 1 })}</Text>
                <Text style={T.tiny} numberOfLines={1}>{tr(t.type_label)}</Text>
              </View>
              {t.manual ? (
                <View style={[styles.mark, { backgroundColor: C.warnSoft }]}><Icon name="clock" size={15} color={C.warn} /></View>
              ) : (
                <View style={[styles.mark, { backgroundColor: ok ? C.present : C.absent }]}>
                  <Icon name={ok ? 'check' : 'close'} size={14} color="#fff" weight="bold" />
                </View>
              )}
            </View>
          );
        })}
      </Animated.View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F4F5F9' },
  top: { paddingHorizontal: S.lg, gap: S.md, paddingBottom: S.sm },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: S.md },
  x: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  count: { width: 40, textAlign: 'right', fontSize: 14, color: C.ink2 },
  bars: { flexDirection: 'row', gap: 4 },
  bar: { flex: 1, height: 4, borderRadius: 2 },
  kicker: { fontSize: 11.5, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase', color: C.ink3 },
  h1: { fontSize: 19, lineHeight: 25, fontWeight: '700', letterSpacing: -0.3, color: C.ink },
  passage: { fontSize: 15, lineHeight: 23, color: C.ink, padding: S.lg, borderRadius: R.lg, backgroundColor: '#fff' },
  foot: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: S.sm, paddingHorizontal: S.lg, paddingTop: S.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(14,21,48,0.08)' },
  badge: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  verdict: { fontSize: 16, fontWeight: '800', letterSpacing: -0.3 },
  retry: { width: 44, height: 44, borderRadius: 16, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, height: 50, paddingHorizontal: S.lg, borderRadius: 16 },
  btnText: { fontSize: 15.5, fontWeight: '700' },
  card: { padding: S.xl, gap: S.lg, borderRadius: R.xl, backgroundColor: '#fff' },
  medal: { width: 104, height: 104, borderRadius: 52, alignItems: 'center', justifyContent: 'center', boxShadow: '0 16px 30px -14px rgba(120,80,0,0.55)' },
  headline: { fontSize: 26, lineHeight: 32, fontWeight: '800', letterSpacing: -0.6, color: C.ink, textAlign: 'center' },
  track: { height: 10, borderRadius: 5, backgroundColor: '#EEF0F5', overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 5 },
  tile: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 60, borderRadius: R.md },
  rBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 52, borderRadius: 16 },
  qRow: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: S.sm },
  qNum: { width: 32, height: 32, borderRadius: 10, backgroundColor: '#F1F3F9', alignItems: 'center', justifyContent: 'center' },
  mark: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
});
