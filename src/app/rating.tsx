import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { fileUrl } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { fullName } from '@/lib/format';
import { useLoad } from '@/lib/use-load';
import { Chips } from '@/features/learn/shared';
import { GOLD, LiveMark, moment, month, ROLE, Star, Stars, surveyApi, type MyResult, type Ranking, type TRole } from '@/features/survey/shared';
import { Glass } from '@/ui/Glass';
import { Icon } from '@/ui/Icon';
import { Avatar, Empty, ErrorBox, Loading, Row, Screen, Section, Segmented } from '@/ui/kit';
import { C, R, S, T } from '@/ui/theme';

/** A teacher's stars, place and comments, and everyone's ranking, for any month; live while students vote. */
export default function Rating() {
  const { accent } = useMe();
  const params = useLocalSearchParams<{ round?: string }>();
  const [picked, setPicked] = useState<number | null>(Number(params.round) || null);
  const want = useRef(picked);
  const q = useLoad(() => surveyApi.teacher(want.current), []);
  const [role, setRole] = useState<TRole | null>(null);
  const [fail, setFail] = useState<string | null>(null);
  const d = q.data;
  const r = d?.round;
  const live = !!d?.open && (!picked || !!r?.live);

  // The month last asked for wins, whichever answer comes first.
  const setData = q.setData;
  const look = async (id: number | null, quiet: boolean) => {
    try {
      const v: Ranking = await surveyApi.teacher(id);
      if (want.current !== id) return;
      setData(v);
      setFail(null);
    } catch (e: any) {
      if (want.current === id && !quiet) setFail(e?.message || 'Xatolik yuz berdi');
    }
  };
  const lookRef = useRef(look);
  useEffect(() => {
    lookRef.current = look;
  });
  const pick = (id: number) => {
    want.current = id;
    setPicked(id);
    void look(id, false);
  };
  useFocusEffect(
    useCallback(() => {
      if (!live) return;
      const id = setInterval(() => AppState.currentState === 'active' && void lookRef.current(want.current, true), 15_000);
      return () => clearInterval(id);
    }, [live]),
  );

  const mine = d?.mine ?? [];
  const has = (x: TRole) => !!d?.ranking.some((y) => y.role === x);
  const wanted: TRole = role ?? mine[0]?.role ?? 'main';
  const shown: TRole = has(wanted) ? wanted : has('main') ? 'main' : 'support';
  const rows = d?.ranking.filter((x) => x.role === shown) ?? [];
  const chosen = picked ?? r?.id ?? null;
  return (
    <Screen back title="Ustozlar reytingi" subtitle={r ? `${month(r.month)} ${r.year}` : undefined} right={r?.live ? <LiveMark /> : undefined} refreshing={q.refreshing} onRefresh={q.refresh}>
      {q.loading ? (
        <Loading />
      ) : !d ? (
        <ErrorBox message={q.error ?? ''} onRetry={q.reload} />
      ) : !d.enabled ? (
        <Empty icon="star" title="Reyting yoqilmagan" text="Uni o‘quv markazi administratori yoqadi." />
      ) : !r ? (
        <Empty icon="star" title="Hali natija yo‘q" text={d.next ? `Birinchi so‘rovnoma ${moment(d.next.starts_at)} da ochiladi.` : undefined} />
      ) : (
        <>
          {d.rounds.length > 1 ? (
            <Chips tint={C.ink} value={chosen} onChange={pick} items={d.rounds.map((x) => ({ key: x.id, label: `${month(x.month)}${x.year !== d.rounds[0].year ? ` ${x.year}` : ''}${x.live ? ', jonli' : ''}` }))} />
          ) : null}
          {fail ? <Text style={styles.fail} accessibilityLiveRegion="polite">{fail}</Text> : null}
          <View style={{ gap: S.lg, opacity: chosen === r.id ? 1 : 0.5 }}>
            {mine.length ? mine.map((m) => <Mine key={`${r.id}${m.role}`} m={m} min={d.min_votes} live={r.live} title={mine.length > 1} />) : <Empty icon="star" title={r.live ? 'Sizga hali baho berilmagan' : 'Bu oy sizni hech kim baholamagan'} text={r.live ? `Yulduz va o‘rningiz ${d.min_votes} ta bahodan keyin shu yerda chiqadi.` : undefined} />}
            {d.open && d.next && (r.live || !picked) ? (
              <View style={[styles.note, { backgroundColor: accent.soft }]}>
                <Icon name="clock" size={17} color={accent.deep} />
                <Text style={[styles.noteText, { color: accent.deep }]}>
                  {r.live
                    ? `O‘rin va yulduzlar har bir bahodan keyin yangilanadi. Izohlar ${moment(d.next.ends_at)} dan keyin chiqadi.`
                    : `${month(d.next.month)} oyi so‘rovnomasi ketmoqda. Reyting ${d.min_votes} ta bahodan keyin jonli ko‘rinadi.`}
                </Text>
              </View>
            ) : null}
            {d.ranking.length ? (
              <Section title="Hamma ustozlar">
                {has('main') && has('support') ? <Segmented<TRole> value={shown} onChange={setRole} items={[{ key: 'main', label: 'Asosiy' }, { key: 'support', label: 'Support' }]} /> : null}
                <Glass style={{ paddingHorizontal: S.lg }}>
                  {rows.map((x, i) => (
                    <Row
                      key={x.teacher_id}
                      last={i === rows.length - 1}
                      left={
                        <View style={styles.left}>
                          <Text style={[T.num, styles.place, x.place === 1 && { color: C.warn }]}>{x.place}</Text>
                          <Avatar uri={fileUrl(x.photo, 'teachers')} person={x} size={44} />
                        </View>
                      }
                      title={x.me ? `${fullName(x)} (siz)` : fullName(x)}
                      titleStyle={x.me ? { color: accent.deep } : undefined}
                      subtitle={x.place === 1 && !r.live ? (shown === 'main' ? 'Oy ustozi' : 'Oy support ustozi') : `${x.votes} ta baho`}
                      right={<Score avg={x.avg} />}
                    />
                  ))}
                </Glass>
              </Section>
            ) : null}
          </View>
          {d.history.length ? (
            <Section title="Oylar bo‘yicha natijangiz">
              <Glass style={{ paddingHorizontal: S.lg }}>
                {d.history.map((h, i) => (
                  <Row
                    key={`${h.id}${h.role}`}
                    last={i === d.history.length - 1}
                    onPress={h.id === chosen ? undefined : () => router.push(`/rating?round=${h.id}` as never)}
                    title={`${month(h.month)} ${h.year}`}
                    subtitle={`${ROLE[h.role]}, ${h.votes} ta baho`}
                    right={
                      <View style={[styles.left, { gap: S.md }]}>
                        <Text style={[styles.histPlace, h.place === 1 && { color: C.warn }]}>{h.place}-o‘rin</Text>
                        <Score avg={h.avg} />
                      </View>
                    }
                  />
                ))}
              </Glass>
            </Section>
          ) : null}
        </>
      )}
    </Screen>
  );
}

const Score = ({ avg }: { avg: number }) => (
  <View style={styles.score}>
    <Star size={20} />
    <Text style={[T.num, { fontSize: 18 }]}>{avg.toFixed(2)}</Text>
  </View>
);

function Mine({ m, min, live, title }: { m: MyResult; min: number; live: boolean; title: boolean }) {
  const { accent } = useMe();
  if (!m.enough)
    return (
      <Empty
        icon={live ? 'clock' : 'lock'}
        title={`${title ? `${ROLE[m.role]}: ` : ''}${live ? `hozircha ${m.votes} ta baho` : 'baholar kam'}`.replace(/^./, (c) => c.toUpperCase())}
        text={live ? `Yana ${min - m.votes} ta bahodan keyin yulduz va o‘rningiz shu yerda chiqadi.` : `Kim baholagani bilinib qolmasligi uchun natija kamida ${min} ta bahodan keyin ko‘rinadi.`}
      />
    );
  return (
    <Glass radius={R.xl} strong style={{ padding: S.xl, gap: S.lg }}>
      <View>
        {title ? <Text style={[T.sub, { fontWeight: '600', marginBottom: S.xs }]}>{ROLE[m.role]}</Text> : null}
        <View style={styles.top}>
          <Text style={[T.num, { fontSize: 52, lineHeight: 58 }]}>{m.avg!.toFixed(2)}</Text>
          <View style={{ gap: 3, paddingBottom: 9, flexShrink: 1 }}>
            <Stars value={m.avg!} size={20} />
            <Text style={T.small}>{m.votes} ta baho</Text>
          </View>
        </View>
        <Text style={T.head}>{m.total > 1 ? `${m.total} ustoz orasida ${m.place}-o‘rin` : `${m.place}-o‘rin`}</Text>
      </View>
      {m.dist ? (
      <View style={{ gap: 6 }}>
        {[5, 4, 3, 2, 1].map((n) => (
          <View key={n} style={styles.bar} accessible accessibilityLabel={`${n} yulduz: ${m.dist![n - 1]} ta`}>
            <Text style={styles.barNum}>{n}</Text>
            <Star size={15} />
            <View style={styles.track}><View style={[styles.fill, { width: `${(m.dist![n - 1] / m.votes) * 100}%` }]} /></View>
            <Text style={[styles.barNum, { minWidth: 24, textAlign: 'right' }]}>{m.dist![n - 1]}</Text>
          </View>
        ))}
      </View>
      ) : null}
      {live ? null : (
      <View style={styles.words}>
        <Text style={[T.head, { fontSize: 15 }]}>O‘quvchilar yozgan</Text>
        {m.comments.length ? (
          <Text style={[T.body, { lineHeight: 25, color: C.ink2 }]} selectable>
            {m.comments.map((c, i) => (
              <Text key={i}>
                {i ? <Text style={{ color: accent.tint, fontWeight: '800' }}>{'  |  '}</Text> : null}
                {c}
              </Text>
            ))}
          </Text>
        ) : (
          <Text style={T.sub}>Bu oy izoh yozilmagan.</Text>
        )}
      </View>
      )}
    </Glass>
  );
}

const styles = StyleSheet.create({
  fail: { padding: S.md, borderRadius: R.sm, overflow: 'hidden', backgroundColor: C.absentSoft, color: C.absent, fontSize: 14, fontWeight: '600' },
  histPlace: { fontSize: 14, fontWeight: '600', color: C.ink2, fontVariant: ['tabular-nums'] },
  note: { flexDirection: 'row', alignItems: 'center', gap: S.sm, borderRadius: R.md, paddingHorizontal: S.lg, paddingVertical: S.md },
  noteText: { flex: 1, fontSize: 14, lineHeight: 19, fontWeight: '600' },
  left: { flexDirection: 'row', alignItems: 'center', gap: S.sm },
  place: { width: 26, textAlign: 'center', fontSize: 18, color: C.ink3 },
  score: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  top: { flexDirection: 'row', alignItems: 'flex-end', gap: S.md, flexWrap: 'wrap' },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  barNum: { fontSize: 13, fontWeight: '600', color: C.ink3, fontVariant: ['tabular-nums'], minWidth: 9 },
  track: { flex: 1, height: 8, borderRadius: 4, backgroundColor: C.noneSoft, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: GOLD },
  words: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line, paddingTop: S.lg, gap: S.xs },
});
