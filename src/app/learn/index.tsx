import { useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import Animated, { FadeInRight } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { lms, SKILL_LABEL, THEME_BG, type Skill, type UnitCard } from '@/lib/lms';
import { useLoad } from '@/lib/use-load';
import { ChildPicker } from '@/features/parent/ChildPicker';
import { go, notify, useInTab, useLearner } from '@/features/learn/shared';
import { Icon, type IconName } from '@/ui/Icon';
import { Empty, ErrorBox, haptic, Loading, Screen, Stat, Tap } from '@/ui/kit';
import { C, R, S, T } from '@/ui/theme';
import { isEn, t as tr } from '@/lib/i18n';

const MON = ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avg', 'sen', 'okt', 'noy', 'dek'];
const MON_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "2026-12-02" → "2-dek", or "Dec 2" for an English-language center. */
const dayMon = (d?: string) =>
  !d ? '' : isEn() ? `${MON_EN[Number(d.slice(5, 7)) - 1] || ''} ${Number(d.slice(8, 10))}` : `${Number(d.slice(8, 10))}-${MON[Number(d.slice(5, 7)) - 1] || ''}`;

/** Pick an icon for the card from what the unit covers. */
function unitIcon(u: UnitCard): IconName {
  const s = `${u.title} ${u.subtitle}`.toLowerCase();
  if (/listen/.test(s)) return 'volumeOn';
  if (/speak/.test(s)) return 'mic';
  if (/writ/.test(s)) return 'edit';
  if (/film|video|movie/.test(s)) return 'film';
  return 'book';
}

/** The student's units as a carousel of coloured cards; tapping one opens the unit. */
export default function Units() {
  const learner = useLearner();
  const inTab = useInTab();
  const q = useLoad(() => lms.overview(learner.studentId), [learner.studentId, learner.ready]);
  const d = q.data;
  const st = d?.stats;

  return (
    <Screen back={!inTab} title={tr('Darslar')} subtitle={learner.isParent ? learner.childName : tr('Har dars kuni yangi unit ochiladi')} refreshing={q.refreshing} onRefresh={q.refresh}>
      <ChildPicker />
      {q.loading || !learner.ready ? (
        <Loading />
      ) : q.error && !d ? (
        <ErrorBox message={q.error} onRetry={q.reload} />
      ) : d && d.mode !== 'units' ? (
        <Empty icon="layers" title={tr('Unitlar yoqilmagan')} text={tr('O‘quv markazingiz bu bo‘limni yoqqanda shu yerda ko‘rinadi.')} />
      ) : d ? (
        <>
          {st ? (
            <View style={styles.stats}>
              {d.coins_enabled ? <Stat label={tr('Coin')} icon="coin" value={Math.floor(st.coins)} tone={C.warn} style={styles.stat} /> : null}
              <Stat label={tr('Guruhda o‘rin')} icon="trophy" value={st.ranks?.group ? `${st.ranks.group.rank}` : '—'} suffix={st.ranks?.group ? ` / ${st.ranks.group.total}` : undefined} tone="#7C4DFF" style={styles.stat} />
              <Stat label={tr('Markaz reytingi')} icon="star" value={st.ranks?.branch ? `${st.ranks.branch.rank}` : '—'} suffix={st.ranks?.branch ? ` / ${st.ranks.branch.total}` : undefined} tone="#E5384F" style={styles.stat} />
              <Stat label={tr('Oylik o‘rtacha')} icon="trend" value={st.month_avg ?? '—'} suffix={st.month_avg !== null ? '%' : undefined} tone={C.present} style={styles.stat} />
            </View>
          ) : null}
          {st?.level ? (
            <View style={styles.level}>
              <Icon name="school" size={16} color="#2F5BFF" />
              <Text style={[T.small, { color: C.ink2 }]}>{tr('Daraja')}</Text>
              <Text style={[T.head, { fontSize: 15, marginLeft: 'auto' }]} numberOfLines={1}>{st.level}</Text>
            </View>
          ) : null}
          {st?.skills?.length ? <Skills skills={st.skills} /> : null}
          {!d.units.length ? <Empty icon="layers" title={tr('Hali unit yo‘q')} text={tr('Ustoz dars kunlariga unit biriktirganda shu yerda chiqadi.')} /> : <Carousel units={d.units} />}
        </>
      ) : null}
    </Screen>
  );
}

function Skills({ skills }: { skills: { skill: Skill; pct: number | null }[] }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -S.lg }} contentContainerStyle={{ paddingHorizontal: S.lg, gap: S.sm }}>
      {skills.map((s) => (
        <View key={s.skill} style={styles.skill}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: S.sm }}>
            <Text style={[T.small, { color: C.ink2 }]}>{SKILL_LABEL[s.skill]}</Text>
            <Text style={[T.num, { fontSize: 13 }]}>{s.pct === null ? '—' : `${s.pct}%`}</Text>
          </View>
          <View style={styles.sTrack}><View style={[styles.sFill, { width: `${s.pct ?? 0}%` }]} /></View>
        </View>
      ))}
    </ScrollView>
  );
}

function Carousel({ units }: { units: UnitCard[] }) {
  const { width } = useWindowDimensions();
  const cardW = Math.min(260, Math.round(width * 0.64));
  const gap = S.md;
  const side = Math.max(S.lg, (width - cardW) / 2);
  const ref = useRef<ScrollViewInstance>(null);
  // Bring the unit to work on next (first open one under 100%) into the middle.
  let featured = units.findIndex((u) => u.state !== 'locked' && (u.pct ?? 0) < 100);
  if (featured < 0) featured = Math.max(0, units.filter((u) => u.state !== 'locked').length - 1);
  useEffect(() => {
    const t = setTimeout(() => ref.current?.scrollTo({ x: featured * (cardW + gap), animated: false }), 0);
    return () => clearTimeout(t);
  }, [featured, cardW, gap]);

  return (
    <ScrollView
      ref={ref}
      horizontal
      showsHorizontalScrollIndicator={false}
      snapToInterval={cardW + gap}
      decelerationRate="fast"
      style={{ marginHorizontal: -S.lg }}
      contentContainerStyle={{ paddingHorizontal: side, gap, paddingVertical: S.sm }}>
      {units.map((u, i) => (
        <Animated.View key={u.id} entering={FadeInRight.delay(Math.min(i, 5) * 50).duration(260)}>
          <UnitTile u={u} w={cardW} featured={i === featured} />
        </Animated.View>
      ))}
    </ScrollView>
  );
}

function UnitTile({ u, w, featured }: { u: UnitCard; w: number; featured: boolean }) {
  const bg = THEME_BG[u.theme] || THEME_BG.blue;
  const locked = u.state === 'locked';
  const started = u.pct !== null && u.pct > 0;
  return (
    <Tap
      onPress={() => {
        if (locked) {
          haptic.warn();
          notify(u.lock_reason || tr('Oldingi unitni tugating'), 'bad');
          return;
        }
        go(`/learn/unit/${u.id}`);
      }}
      scaleTo={0.97}
      accessibilityRole="button"
      accessibilityLabel={`Unit ${u.code}: ${u.title}${locked ? ', qulflangan' : `, ${u.pct ?? 0}%`}`}>
      <View style={[styles.tile, { width: w, height: featured ? w * 1.18 : w * 1.1, marginTop: featured ? 0 : w * 0.04 }, locked && { opacity: 0.75 }]}>
        <LinearGradient colors={[`${bg}`, `${bg}D9`]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <View style={[styles.dot, { width: 120, height: 120, right: -40, top: -36 }]} />
        <View style={[styles.dot, { width: 70, height: 70, left: -24, bottom: 40 }]} />
        <Text style={styles.code}>Unit {u.code}</Text>
        <Text style={styles.sub} numberOfLines={2}>{u.subtitle || u.title}</Text>
        <View style={styles.circle}>
          <Icon name={locked ? 'lock' : unitIcon(u)} size={30} color="#fff" />
        </View>
        {locked ? (
          <View style={[styles.pill, { backgroundColor: 'rgba(255,255,255,0.22)' }]}>
            <Icon name="lock" size={13} color="#fff" />
            <Text style={[styles.pillText, { color: '#fff' }]}>{tr('Qulflangan')}</Text>
          </View>
        ) : (
          <View style={styles.pill}>
            <Text style={styles.pillText}>{started ? `${Math.round(u.pct ?? 0)}%` : tr('Boshlash')}</Text>
          </View>
        )}
        <Text style={styles.date}>{dayMon(u.date)}</Text>
      </View>
    </Tap>
  );
}

const styles = StyleSheet.create({
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: S.sm },
  stat: { flexBasis: '47%', flexGrow: 1 },
  level: { flexDirection: 'row', alignItems: 'center', gap: S.sm, height: 48, paddingHorizontal: S.lg, borderRadius: R.md, backgroundColor: 'rgba(255,255,255,0.8)' },
  skill: { width: 128, gap: 6, padding: S.md, borderRadius: R.md, backgroundColor: 'rgba(255,255,255,0.8)' },
  sTrack: { height: 5, borderRadius: 3, backgroundColor: '#ECEEF5', overflow: 'hidden' },
  sFill: { height: '100%', borderRadius: 3, backgroundColor: '#F2B705' },
  tile: { borderRadius: 28, padding: S.lg, alignItems: 'center', overflow: 'hidden', boxShadow: '0 18px 36px -20px rgba(14,21,48,0.55)' },
  dot: { position: 'absolute', borderRadius: 999, backgroundColor: '#fff', opacity: 0.1 },
  code: { color: '#fff', fontSize: 24, fontWeight: '800', letterSpacing: -0.5, marginTop: S.xs },
  sub: { color: 'rgba(255,255,255,0.88)', fontSize: 13, fontWeight: '600', textAlign: 'center', marginTop: 4, minHeight: 34 },
  circle: { width: 72, height: 72, borderRadius: 36, marginTop: 'auto', backgroundColor: 'rgba(255,255,255,0.2)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)', alignItems: 'center', justifyContent: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 'auto', height: 38, minWidth: 96, paddingHorizontal: S.lg, borderRadius: R.pill, backgroundColor: '#FFD43B', justifyContent: 'center' },
  pillText: { fontSize: 15, fontWeight: '800', color: C.ink },
  date: { color: 'rgba(255,255,255,0.85)', fontSize: 12.5, fontWeight: '700', marginTop: S.sm },
});
