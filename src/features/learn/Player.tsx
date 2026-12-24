import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { useEvent } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import Animated, { FadeIn } from 'react-native-reanimated';
import { lms, mediaUrl, type Content, type PlayTask } from '@/lib/lms';
import { Icon } from '@/ui/Icon';
import { play } from '@/lib/sound';
import { haptic as feel } from '@/ui/kit';
import { C, R, S, T } from '@/ui/theme';
import { notify } from './shared';
import { t as tr } from '@/lib/i18n';

/** Choosing an answer is felt and heard. */
const haptic = {
  ...feel,
  tap: () => {
    feel.tap();
    play('pick');
  },
};

export type Answers = Record<string, unknown>;
export type St = 'ok' | 'bad' | null;
const Y = '#F2B705';
const YSOFT = '#FFF7D1';
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

// Picked answers turn yellow; after checking they turn green or red.
const tone = (s: St, on = false, _accent?: string) =>
  s === 'ok' ? { borderColor: C.present, backgroundColor: C.presentSoft } : s === 'bad' ? { borderColor: C.absent, backgroundColor: C.absentSoft } : on ? { borderColor: '#F2B705', backgroundColor: '#FFF3B8' } : { borderColor: 'rgba(14,21,48,0.1)', backgroundColor: '#fff' };

function Mark({ s }: { s: St }) {
  if (!s) return null;
  return <Icon name={s === 'ok' ? 'checkCircle' : 'xCircle'} size={18} color={s === 'ok' ? C.present : C.absent} />;
}

/** Every key of a task has an answer the grader can read (ordering needs every piece placed). */
export function isAnswered(task: PlayTask, answers: Answers, k: string) {
  const v = answers[k];
  if (v === undefined || v === null || v === '') return false;
  if (Array.isArray(v)) {
    if (!v.length) return false;
    if (task.type === 'ordering') return v.length === ((task.content.questions?.[Number(k)]?.parts as string[]) || []).length;
  }
  return true;
}

/** The answering surface of one auto-graded task. */
export function TaskBody({ task, ...p }: BodyProps & { task: PlayTask }) {
  return <Body type={task.type} {...p} />;
}

export function TaskMedia({ task }: { task: PlayTask }) {
  return <Media c={task.content} hideImage={task.type === 'image_label'} />;
}

/* ------------------------------------------------------------------ media */

export function AudioBar({ uri, label = 'Audio' }: { uri: string; label?: string }) {
  const player = useVideoPlayer(uri, (pl) => {
    pl.loop = false;
  });
  const { isPlaying } = useEvent(player, 'playingChange', { isPlaying: player.playing });
  return (
    <View style={styles.audio}>
      <Pressable
        onPress={() => {
          feel.tap();
          if (isPlaying) player.pause();
          else {
            if (player.duration && player.currentTime >= player.duration - 0.3) player.replay();
            else player.play();
          }
        }}
        accessibilityRole="button"
        accessibilityLabel={isPlaying ? tr('To‘xtatish') : 'Eshitish'}
        style={styles.audioBtn}>
        <Icon name={isPlaying ? 'pause' : 'play'} size={20} color="#fff" />
      </Pressable>
      <Text style={[T.head, { flex: 1 }]}>{label}</Text>
      <Pressable onPress={() => player.seekBy(-5)} hitSlop={8} accessibilityLabel={tr('5 soniya orqaga')} style={styles.audioSmall}>
        <Icon name="history" size={18} color={C.ink2} />
      </Pressable>
      <VideoView player={player} style={{ width: 1, height: 1, opacity: 0 }} nativeControls={false} />
    </View>
  );
}

function Media({ c, hideImage }: { c: Content; hideImage?: boolean }) {
  const img = !hideImage ? mediaUrl(c.image) : undefined;
  const audio = mediaUrl(c.audio);
  if (!c.passage && !audio && !img) return null;
  return (
    <View style={{ gap: S.sm }}>
      {img ? <Image source={img} style={styles.img} contentFit="contain" /> : null}
      {audio ? <AudioBar uri={audio} label={tr('Audio yozuv')} /> : null}
      {c.passage ? <Text style={styles.passage}>{c.passage}</Text> : null}
    </View>
  );
}

/* ------------------------------------------------------------------ bodies */

export type BodyProps = { c: Content; answers: Answers; set: (k: string, v: unknown) => void; locked: (k: string) => boolean; status: (k: string) => St; accent: string; /** Number of the first question shown, when a task is split into one question per screen. */ n0?: number };

/* ------------------------------------------------------------------ steps */

/** Types whose questions stand alone: each one gets its own screen (a map shows again on each label). Texts with blanks stay whole. */
const SPLIT = new Set<PlayTask['type']>(['mcq_single', 'mcq_multi', 'tfng', 'short_answer', 'matching', 'ordering', 'image_label']);

/** One screen of an exercise: a whole task, or one question of it (`one` is that question's key). */
export type Step = { id: string; task: PlayTask; keys: string[]; one: string | null; ti: number };

export function stepsOf(tasks: PlayTask[]): Step[] {
  return tasks.flatMap((task, ti): Step[] =>
    SPLIT.has(task.type) && task.keys.length > 1
      ? task.keys.map((k) => ({ id: `${task.id}:${k}`, task, keys: [k], one: k, ti }))
      : [{ id: String(task.id), task, keys: task.keys, one: null, ti }],
  );
}

/** The answering surface for one step: a split step sees its single question as question "0". */
export function stepView(step: Step, answers: Answers, set: (k: string, v: unknown) => void, status: (k: string) => St, locked: (k: string) => boolean) {
  const c = step.task.content;
  const k = step.one;
  if (k === null) return { c, answers, set, status, locked, n0: 0 };
  const i = Number(k);
  const t = step.task.type;
  const sliced = t === 'matching' ? { ...c, items: [c.items?.[i]] } : t === 'image_label' ? { ...c, labels: [c.labels?.[i]] } : { ...c, questions: [c.questions?.[i]] };
  // Other picks stay visible to matching, which greys out options already used.
  const others = Object.fromEntries(Object.entries(answers).filter(([x]) => x !== k).map(([x, v]) => [`o${x}`, v]));
  return { c: sliced, answers: { ...others, 0: answers[k] }, set: (_: string, v: unknown) => set(k, v), status: () => status(k), locked: () => locked(k), n0: i };
}

function Body(p: BodyProps & { type: PlayTask['type'] }) {
  switch (p.type) {
    case 'mcq_single':
    case 'mcq_multi':
      return <Mcq {...p} multi={p.type === 'mcq_multi'} />;
    case 'tfng':
      return <Tfng {...p} />;
    case 'gap_fill':
      return <Gaps {...p} />;
    case 'drag_words':
      return <DragWords {...p} />;
    case 'short_answer':
      return <Short {...p} />;
    case 'matching':
      return <Matching {...p} />;
    case 'ordering':
      return <Ordering {...p} />;
    case 'image_label':
      return <ImageLabel {...p} />;
    default:
      return null;
  }
}

function QHead({ n, text, s }: { n: number; text: string; s: St }) {
  return (
    <View style={{ flexDirection: 'row', gap: S.sm, alignItems: 'flex-start' }}>
      <Text style={[T.body, { color: C.ink3, fontWeight: '700' }]}>{n}.</Text>
      <Text style={[T.body, { flex: 1, fontWeight: '500' }]}>{text}</Text>
      <Mark s={s} />
    </View>
  );
}

function Choice({ label, letter, on, s, disabled, onPress, accent, square }: { label: string; letter?: string; on: boolean; s: St; disabled: boolean; onPress: () => void; accent: string; square?: boolean }) {
  const t = on ? tone(s, true, accent) : tone(null);
  const fg = C.ink;
  return (
    <Pressable onPress={() => { haptic.tap(); onPress(); }} disabled={disabled} accessibilityRole={square ? 'checkbox' : 'radio'} accessibilityState={{ checked: on, disabled }} style={({ pressed }) => [styles.choice, t, pressed && { transform: [{ scale: 0.98 }] }]}>
      {letter ? (
        <View style={[styles.letter, square && { borderRadius: 6 }, { backgroundColor: on && !s ? '#FFD43B' : C.noneSoft }]}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: on && !s ? C.ink : C.ink2 }}>{letter}</Text>
        </View>
      ) : null}
      <Text style={[T.body, { color: fg, flex: letter ? 1 : undefined, fontSize: 15 }]}>{label}</Text>
    </Pressable>
  );
}

function Mcq({ c, answers, set, locked, status, accent, multi, n0 = 0 }: BodyProps & { multi: boolean }) {
  return (
    <View style={{ gap: S.lg }}>
      {(c.questions || []).map((q: Content, i: number) => {
        const k = String(i);
        const s = status(k);
        const picked = multi ? ((answers[k] as number[]) || []) : answers[k];
        return (
          <View key={k} style={{ gap: S.sm }}>
            <QHead n={n0 + i + 1} text={q.text || (multi ? `Choose ${q.pick} answers` : 'Choose the correct answer')} s={s} />
            {multi && q.pick > 1 ? <Text style={T.small}>{q.pick} ta javobni tanlang</Text> : null}
            {(q.options || []).map((o: string, j: number) => {
              const on = multi ? (picked as number[]).includes(j) : picked === j;
              return (
                <Choice
                  key={j}
                  label={o}
                  letter={LETTERS[j]}
                  on={on}
                  s={on ? s : null}
                  square={multi}
                  accent={accent}
                  disabled={locked(k)}
                  onPress={() => set(k, multi ? (on ? (picked as number[]).filter((x) => x !== j) : [...(picked as number[]), j]) : j)}
                />
              );
            })}
          </View>
        );
      })}
    </View>
  );
}

function Tfng({ c, answers, set, locked, status, accent, n0 = 0 }: BodyProps) {
  const yn = c.variant === 'ynng';
  const opts: [string, string][] = [['T', yn ? 'Yes' : 'True'], ['F', yn ? 'No' : 'False'], ['NG', 'Not given']];
  return (
    <View style={{ gap: S.lg }}>
      {(c.questions || []).map((q: Content, i: number) => {
        const k = String(i);
        const s = status(k);
        return (
          <View key={k} style={{ gap: S.sm }}>
            <QHead n={n0 + i + 1} text={q.text} s={s} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: S.sm }}>
              {opts.map(([v, l]) => (
                <Choice key={v} label={l} on={answers[k] === v} s={answers[k] === v ? s : null} accent={accent} disabled={locked(k)} onPress={() => set(k, v)} />
              ))}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const parts = (text: string) => String(text || '').split(/\[\[(\d+)\]\]/).map((x, i) => (i % 2 ? { blank: x } : { text: x }));

/** Text with inline inputs: React Native can't put a TextInput inside Text, so lines wrap as rows of pieces. */
function Flow({ text, blank }: { text: string; blank: (n: string) => React.ReactNode }) {
  const out: React.ReactNode[] = [];
  parts(text).forEach((p, i) => {
    if ('blank' in p) out.push(<View key={`b${i}`}>{blank(p.blank!)}</View>);
    else
      p.text!.split(/(\n)/).forEach((chunk, j) => {
        if (chunk === '\n') out.push(<View key={`n${i}-${j}`} style={{ width: '100%' }} />);
        else
          chunk.split(/(\s+)/).filter((w) => w.trim()).forEach((w, m) =>
            out.push(<Text key={`t${i}-${j}-${m}`} style={[T.body, { lineHeight: 40 }]}>{w}</Text>),
          );
      });
  });
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 5 }}>{out}</View>;
}

function Gaps({ c, answers, set, locked, status }: BodyProps) {
  return (
    <View style={{ gap: S.sm }}>
      <Flow
        text={c.text}
        blank={(n) => (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
            <Text style={styles.blankNo}>{n}</Text>
            <TextInput
              value={String(answers[n] ?? '')}
              onChangeText={(v) => set(n, v)}
              editable={!locked(n)}
              autoCapitalize="none"
              autoCorrect={false}
              accessibilityLabel={tr('{n}-bo‘sh joy', { n })}
              style={[styles.gap, tone(status(n)), { minWidth: Math.max(70, String(answers[n] ?? '').length * 10 + 24) }]}
            />
          </View>
        )}
      />
      {c.word_limit > 0 ? <Text style={T.small}>Har bir joyga ko‘pi bilan {c.word_limit} ta so‘z</Text> : null}
    </View>
  );
}

/** Tap a blank to make it active (yellow), tap a word to drop it there; tap a filled blank to empty it. */
function DragWords({ c, answers, set, locked, status }: BodyProps) {
  const blanks = useMemo(() => parts(c.text).filter((x) => 'blank' in x).map((x) => x.blank!), [c.text]);
  const [focus, setFocus] = useState<string | null>(null);
  const firstEmpty = blanks.find((n) => !answers[n] && !locked(n)) ?? null;
  const active = focus && !answers[focus] && !locked(focus) ? focus : firstEmpty;
  // A word used twice in the text appears twice in the bank: hide only as many copies as are placed.
  const placed: Record<string, number> = {};
  for (const n of blanks) if (answers[n]) placed[String(answers[n])] = (placed[String(answers[n])] || 0) + 1;
  const seen: Record<string, number> = {};
  const bank = ((c.bank as string[]) || []).map((w, i) => {
    seen[w] = (seen[w] || 0) + 1;
    return { w, i, used: seen[w] <= (placed[w] || 0) };
  });
  const allLocked = blanks.every((n) => locked(n));
  return (
    <View style={{ gap: S.lg }}>
      <View style={styles.textCard}>
        <Flow
          text={c.text}
          blank={(n) => {
            const v = String(answers[n] || '');
            const s = status(n);
            const on = n === active && !v;
            return (
              <Pressable
                disabled={locked(n)}
                onPress={() => {
                  haptic.tap();
                  if (v) set(n, '');
                  setFocus(n);
                }}
                accessibilityRole="button"
                accessibilityLabel={`${tr('{n}-joy', { n })}${v ? `: ${v}` : ''}`}
                style={[styles.slot, v ? [tone(s), { borderStyle: 'solid', borderColor: s ? undefined : '#C9CEDD' }] : on ? { borderColor: Y, backgroundColor: YSOFT, borderStyle: 'solid' } : null]}>
                {v ? (
                  <Animated.Text entering={FadeIn.duration(140)} style={{ fontSize: 15, fontWeight: '600', color: s === 'ok' ? C.present : s === 'bad' ? C.absent : C.ink }}>{v}</Animated.Text>
                ) : (
                  <Icon name="plus" size={14} color={on ? '#B98900' : C.ink3} />
                )}
              </Pressable>
            );
          }}
        />
      </View>
      {!allLocked ? (
        <View style={styles.bankRow} accessibilityLabel={tr('So‘zlar')}>
          {bank.map(({ w, i, used }) =>
            used ? null : (
              <Animated.View key={`${w}-${i}`} entering={FadeIn.duration(140)}>
                <Pressable
                  disabled={!active}
                  onPress={() => {
                    if (!active) return;
                    haptic.tap();
                    set(active, w);
                    setFocus(null);
                  }}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.word, pressed && { transform: [{ scale: 0.95 }], backgroundColor: YSOFT }]}>
                  <Text style={{ fontSize: 15, fontWeight: '600', color: C.ink }}>{w}</Text>
                </Pressable>
              </Animated.View>
            ),
          )}
        </View>
      ) : null}
    </View>
  );
}

function Short({ c, answers, set, locked, status, n0 = 0 }: BodyProps) {
  return (
    <View style={{ gap: S.md }}>
      {(c.questions || []).map((q: Content, i: number) => {
        const k = String(i);
        return (
          <View key={k} style={{ gap: S.xs }}>
            <QHead n={n0 + i + 1} text={q.text} s={status(k)} />
            <TextInput value={String(answers[k] ?? '')} onChangeText={(v) => set(k, v)} editable={!locked(k)} autoCapitalize="none" autoCorrect={false} accessibilityLabel={`${n0 + i + 1}-savol javobi`} style={[styles.input, tone(status(k))]} />
          </View>
        );
      })}
      {c.word_limit > 0 ? <Text style={T.small}>Ko‘pi bilan {c.word_limit} ta so‘z</Text> : null}
    </View>
  );
}

function Matching({ c, answers, set, locked, status, accent, n0 = 0 }: BodyProps) {
  const opts: string[] = c.options || [];
  const used = new Set(Object.values(answers).map(Number));
  return (
    <View style={{ gap: S.md }}>
      <View style={styles.optBox}>
        {c.options_title ? <Text style={[T.small, { fontWeight: '700', color: C.ink2 }]}>{c.options_title}</Text> : null}
        {opts.map((o, j) => (
          <Text key={j} style={[T.body, { fontSize: 15 }, !c.reuse && used.has(j) && { color: C.ink3, textDecorationLine: 'line-through' }]}>
            <Text style={{ fontWeight: '800', color: C.ink2 }}>{LETTERS[j]}  </Text>
            {o}
          </Text>
        ))}
      </View>
      {(c.items || []).map((it: Content, i: number) => {
        const k = String(i);
        const s = status(k);
        return (
          <View key={k} style={{ gap: S.xs }}>
            <QHead n={n0 + i + 1} text={it.text} s={s} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {opts.map((_, j) => {
                const on = answers[k] === j;
                return (
                  <Pressable key={j} disabled={locked(k)} onPress={() => { haptic.tap(); set(k, j); }} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${n0 + i + 1}: ${LETTERS[j]}`} style={[styles.letterBtn, on ? tone(s, true, accent) : tone(null)]}>
                    <Text style={{ fontWeight: '800', fontSize: 15, color: C.ink }}>{LETTERS[j]}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** Build the sentence: tap pieces in order; tap a placed piece to send it back. */
function Ordering({ c, answers, set, locked, status }: BodyProps) {
  return (
    <View style={{ gap: S.xl }}>
      {(c.questions || []).map((q: Content, i: number) => {
        const k = String(i);
        const s = status(k);
        const pieces: string[] = q.parts || [];
        const order = ((answers[k] as string[]) || []).slice(0, pieces.length);
        const left: Record<string, number> = {};
        for (const w of order) left[w] = (left[w] || 0) + 1;
        const seen: Record<string, number> = {};
        const bank = pieces.map((w, j) => {
          seen[w] = (seen[w] || 0) + 1;
          return { w, j, used: seen[w] <= (left[w] || 0) };
        });
        return (
          <View key={k} style={{ gap: S.sm }}>
            {(c.questions || []).length > 1 ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm }}>
                <Text style={[T.small, { fontWeight: '700' }]}>{i + 1}-gap</Text>
                <Mark s={s} />
              </View>
            ) : null}
            <View style={[styles.orderLine, s === 'ok' ? { borderColor: C.present, backgroundColor: C.presentSoft } : s === 'bad' ? { borderColor: C.absent, backgroundColor: C.absentSoft } : null]}>
              {pieces.map((_, j) => {
                const w = order[j];
                const next = j === order.length && !locked(k);
                return w ? (
                  <Pressable
                    key={`p${j}`}
                    disabled={locked(k)}
                    onPress={() => {
                      haptic.tap();
                      set(k, order.filter((_, x) => x !== j));
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`${w}, olib tashlash`}
                    style={styles.piece}>
                    <Animated.Text entering={FadeIn.duration(140)} style={{ fontSize: 15, fontWeight: '600', color: C.ink }}>{w}</Animated.Text>
                  </Pressable>
                ) : (
                  <View key={`e${j}`} style={[styles.pieceEmpty, next && { borderColor: Y, backgroundColor: YSOFT, borderStyle: 'solid' }]} />
                );
              })}
            </View>
            {!locked(k) ? (
              <View style={styles.bankRow}>
                {bank.map(({ w, j, used }) =>
                  used ? null : (
                    <Pressable
                      key={`${w}-${j}`}
                      onPress={() => {
                        haptic.tap();
                        set(k, [...order, w]);
                      }}
                      accessibilityRole="button"
                      style={({ pressed }) => [styles.word, pressed && { transform: [{ scale: 0.95 }], backgroundColor: YSOFT }]}>
                      <Text style={{ fontSize: 15, fontWeight: '600', color: C.ink }}>{w}</Text>
                    </Pressable>
                  ),
                )}
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

function ImageLabel({ c, answers, set, locked, status, accent }: BodyProps) {
  const opts: string[] = c.options || [];
  const img = mediaUrl(c.image);
  return (
    <View style={{ gap: S.md }}>
      {img ? <Image source={img} style={[styles.img, { height: 260 }]} contentFit="contain" /> : null}
      {(c.labels || []).map((l: Content, i: number) => {
        const k = String(i);
        const s = status(k);
        return (
          <View key={k} style={{ gap: S.xs }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm }}>
              <View style={styles.pin}><Text style={{ color: '#fff', fontWeight: '800', fontSize: 13 }}>{l.text || i + 1}</Text></View>
              {opts.length ? null : (
                <TextInput value={String(answers[k] ?? '')} onChangeText={(v) => set(k, v)} editable={!locked(k)} autoCapitalize="none" accessibilityLabel={`${l.text || i + 1} belgisi`} style={[styles.input, { flex: 1 }, tone(s)]} />
              )}
              <Mark s={s} />
            </View>
            {opts.length ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingLeft: 40 }}>
                {opts.map((o) => (
                  <Choice key={o} label={o} on={answers[k] === o} s={answers[k] === o ? s : null} accent={accent} disabled={locked(k)} onPress={() => set(k, o)} />
                ))}
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

/* ------------------------------------------------------------------ manual */

function Graded({ s }: { s?: { score: number | null; feedback: string | null } }) {
  if (!s) return null;
  if (s.score === null)
    return (
      <View style={[styles.note, { backgroundColor: C.warnSoft }]}>
        <Text style={{ color: C.warn, fontWeight: '600', fontSize: 14 }}>{tr('Yuborildi. Ustoz tekshirgach baho shu yerda chiqadi.')}</Text>
      </View>
    );
  return (
    <View style={[styles.note, { backgroundColor: C.presentSoft }]}>
      <Text style={{ color: C.present, fontSize: 14 }}>
        <Text style={[T.num, { color: C.present, fontSize: 20 }]}>{s.score}%</Text> — {tr('ustoz bahosi')}
      </Text>
      {s.feedback ? <Text style={[T.body, { fontSize: 14 }]}>{s.feedback}</Text> : null}
    </View>
  );
}

export function Writing({ task, readOnly, accent, onSent }: { task: PlayTask; readOnly?: boolean; accent: string; onSent?: () => void }) {
  const prev = task.state.text;
  const [text, setText] = useState(((prev?.answer as { text?: string } | undefined)?.text) || '');
  const [sent, setSent] = useState(prev ? { score: prev.score, feedback: prev.feedback } : undefined);
  const [busy, setBusy] = useState(false);
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const min = task.content.min_words || 0;
  const graded = sent?.score !== null && sent?.score !== undefined;
  return (
    <View style={{ gap: S.sm }}>
      <Text style={styles.passage}>{task.content.prompt}</Text>
      <TextInput value={text} onChangeText={setText} editable={!readOnly && !graded} multiline placeholder={tr('Javobingizni shu yerga yozing…')} placeholderTextColor={C.ink3} accessibilityLabel="Writing javobi" style={[styles.input, { minHeight: 200, textAlignVertical: 'top', paddingTop: S.md }]} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.md }}>
        <Text style={[T.small, { flex: 1, color: min && words < min ? C.warn : C.ink3 }]}>{tr('{n} so‘z', { n: words })}{min ? ` · ${tr('kamida {n}', { n: min })}` : ''}</Text>
        {!readOnly && !graded ? (
          <Pressable
            disabled={!words || busy}
            onPress={async () => {
              setBusy(true);
              try {
                await lms.submitWriting(task.id, text);
                setSent({ score: null, feedback: null });
                play('correct');
                notify(tr('Ustozga yuborildi'), 'ok');
                onSent?.();
              } catch (e) {
                notify(e instanceof Error ? e.message : tr('Xatolik'), 'bad');
              } finally {
                setBusy(false);
              }
            }}
            accessibilityRole="button"
            style={[styles.checkBtn, { backgroundColor: accent, opacity: words ? 1 : 0.4 }]}>
            {busy ? <ActivityIndicator color="#fff" size="small" /> : null}
            <Text style={styles.checkText}>{sent ? tr('Qayta yuborish') : tr('Yuborish')}</Text>
          </Pressable>
        ) : null}
      </View>
      <Graded s={sent} />
    </View>
  );
}

/** Recording needs a native audio module this build doesn't ship yet; earlier answers still play here. */
export function Speaking({ task }: { task: PlayTask }) {
  const prev = task.state.audio;
  const uri = mediaUrl((prev?.answer as { audio?: string } | undefined)?.audio);
  return (
    <View style={{ gap: S.sm }}>
      <Text style={styles.passage}>{task.content.prompt}</Text>
      {uri ? <AudioBar uri={uri} label={tr('Sizning javobingiz')} /> : (
        <View style={[styles.note, { backgroundColor: C.noneSoft, flexDirection: 'row', alignItems: 'center', gap: S.sm }]}>
          <Icon name="mic" size={18} color={C.ink2} />
          <Text style={[T.small, { flex: 1, color: C.ink2 }]}>{tr('Ovozli javobni ilmify-edu.uz saytida yozib yuboring — telefon brauzerida ham ishlaydi.')}</Text>
        </View>
      )}
      {prev ? <Graded s={{ score: prev.score, feedback: prev.feedback }} /> : null}
    </View>
  );
}


const styles = StyleSheet.create({
  checkBtn: { flexDirection: 'row', alignItems: 'center', gap: S.sm, height: 44, paddingHorizontal: S.xl, borderRadius: R.pill },
  checkText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  audio: { flexDirection: 'row', alignItems: 'center', gap: S.md, padding: S.sm, paddingRight: S.md, borderRadius: R.pill, backgroundColor: C.noneSoft },
  audioBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' },
  audioSmall: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  img: { width: '100%', height: 220, borderRadius: R.md, backgroundColor: C.noneSoft },
  passage: { fontSize: 15, lineHeight: 23, color: C.ink, padding: S.md, borderRadius: R.md, backgroundColor: '#F4F6FB' },
  choice: { flexDirection: 'row', alignItems: 'center', gap: S.sm, minHeight: 52, backgroundColor: '#fff', paddingHorizontal: S.md, paddingVertical: S.sm, borderRadius: R.sm, borderWidth: 1.5 },
  letter: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  blankNo: { fontSize: 11, fontWeight: '800', color: C.ink3 },
  gap: { height: 38, borderRadius: 10, borderWidth: 1.5, paddingHorizontal: 8, fontSize: 15, color: C.ink, textAlign: 'center' },
  bank: { flexDirection: 'row', flexWrap: 'wrap', gap: S.sm, padding: S.md, borderRadius: R.md, borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'rgba(14,21,48,0.18)' },
  word: { height: 44, paddingHorizontal: S.lg, borderRadius: 14, borderWidth: 1, borderColor: 'rgba(14,21,48,0.1)', backgroundColor: '#fff', justifyContent: 'center', boxShadow: '0 1px 0 rgba(14,21,48,0.06)' },
  slot: { minWidth: 76, height: 38, paddingHorizontal: S.sm, borderRadius: 12, borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'rgba(14,21,48,0.2)', backgroundColor: '#F6F7FB', alignItems: 'center', justifyContent: 'center' },
  textCard: { padding: S.lg, borderRadius: R.lg, backgroundColor: '#fff' },
  bankRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: S.sm, padding: S.md, borderRadius: R.lg, backgroundColor: 'rgba(255,255,255,0.7)' },
  orderLine: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, minHeight: 64, padding: S.sm, borderRadius: R.lg, borderWidth: 1.5, borderColor: 'transparent', backgroundColor: '#fff' },
  piece: { height: 44, paddingHorizontal: S.md, borderRadius: 12, backgroundColor: '#F1F3F9', justifyContent: 'center' },
  pieceEmpty: { width: 56, height: 44, borderRadius: 12, borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'rgba(14,21,48,0.18)' },
  input: { minHeight: 46, borderRadius: R.sm, borderWidth: 1.5, borderColor: C.line, backgroundColor: '#fff', paddingHorizontal: S.md, fontSize: 16, color: C.ink },
  optBox: { gap: 6, padding: S.md, borderRadius: R.md, backgroundColor: '#F4F6FB' },
  letterBtn: { width: 44, height: 44, borderRadius: 12, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  pin: { width: 32, height: 32, borderRadius: 16, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' },
  note: { gap: 4, padding: S.md, borderRadius: R.sm },
});
