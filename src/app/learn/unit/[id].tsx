import { useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { lms, mediaUrl, SKILL_LABEL, youtubeId, type UnitDetail, type WordItem } from '@/lib/lms';
import { useLoad } from '@/lib/use-load';
import { go, notify, useLearner } from '@/features/learn/shared';
import { VideoModal } from '@/features/learn/VideoModal';
import { Icon, type IconName } from '@/ui/Icon';
import { Empty, ErrorBox, haptic, Loading, Screen, Tap } from '@/ui/kit';
import { C, R, S, T } from '@/ui/theme';
import { t } from '@/lib/i18n';

/** One unit, laid out like the web panel: vocabulary, video lesson, exercises and the film. */
export default function UnitScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const learner = useLearner();
  const q = useLoad(() => lms.unit(Number(id), learner.studentId), [id, learner.studentId]);
  const [play, setPlay] = useState<{ url: string; title: string } | null>(null);
  const [wordsOpen, setWordsOpen] = useState(false);
  const [watchedNow, setWatchedNow] = useState(false);
  const u = q.data;

  const open = (url: string, title: string, markVideo?: boolean) => {
    haptic.tap();
    setPlay({ url, title });
    if (markVideo && learner.isStudent && u && !u.video_watched && !watchedNow) {
      setWatchedNow(true);
      lms.watched(u.id).catch(() => {});
    }
  };

  return (
    <Screen back title={u ? `Unit ${u.code}` : 'Unit'} subtitle={u ? u.title : undefined} refreshing={q.refreshing} onRefresh={q.refresh}>
      {q.loading ? (
        <Loading />
      ) : q.error && !u ? (
        <ErrorBox message={q.error} onRetry={q.reload} />
      ) : u?.locked ? (
        <Empty icon="lock" title={t('Unit hali yopiq')} text={u.lock_reason || t('Oldingi unitni tugating.')} />
      ) : u ? (
        <>
          {u.words?.length ? (
            <Animated.View entering={FadeInDown.duration(240)}>
              <Hero
                colors={['#3D7BFF', '#2350E0']}
                icon="star"
                title={t('Lug‘at')}
                sub={t('{n} ta so‘z', { n: u.words.length })}
                pct={Math.round(((u.words_known || u.words.filter((w) => w.known).length) / u.words.length) * 100)}
                open={wordsOpen}
                onPress={() => setWordsOpen((o) => !o)}
              />
              {wordsOpen ? (
                <Animated.View entering={FadeIn.duration(200)} style={{ marginTop: S.md }}>
                  <Words words={u.words} readOnly={!learner.isStudent} color="#2F5BFF" />
                </Animated.View>
              ) : null}
            </Animated.View>
          ) : null}

          {u.video_url ? (
            <Animated.View entering={FadeInDown.delay(60).duration(240)}>
              <Thumb url={u.video_url} kicker={t('Video dars')} title={u.video_title || t('Video dars')} seen={u.video_watched || watchedNow} onPress={() => open(u.video_url!, u.video_title || t('Video dars'), true)} />
            </Animated.View>
          ) : null}

          <Animated.View entering={FadeInDown.delay(120).duration(240)} style={{ gap: S.md }}>
            <Hero colors={['#9B5CFF', '#6A3BE0']} icon="layers" title={t('Mashqlar')} sub={t('{n} ta mashq', { n: u.exercises?.length || 0 })} pct={u.pct ?? 0} />
            <Exercises u={u} />
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(180).duration(240)}>
            {u.film_url ? (
              <Thumb url={u.film_url} kicker="Film" title={u.film_title || t('Film')} onPress={() => open(u.film_url!, u.film_title || t('Film'))} />
            ) : (
              <View style={styles.film}>
                <View style={styles.filmIcon}><Icon name="film" size={24} color="#fff" /></View>
                <View style={{ flex: 1 }}>
                  <Text style={[T.head, { color: '#fff' }]}>{t('Film')}</Text>
                  <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 13 }}>{t('Tez orada!')}</Text>
                </View>
                <View style={styles.lockPill}><Icon name="lock" size={12} color="#fff" /><Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>{t('Qulflangan')}</Text></View>
              </View>
            )}
          </Animated.View>
        </>
      ) : null}
      <VideoModal url={play?.url ?? null} title={play?.title ?? ''} onClose={() => setPlay(null)} />
    </Screen>
  );
}

function Hero({ colors, icon, title, sub, pct, open, onPress }: { colors: [string, string]; icon: IconName; title: string; sub: string; pct: number; open?: boolean; onPress?: () => void }) {
  const body = (
    <View style={styles.hero}>
      <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={[styles.hill, { left: -30, width: 200, height: 120 }]} />
      <View style={[styles.hill, { right: -40, width: 240, height: 150, opacity: 0.1 }]} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.md }}>
        <View style={styles.badge}><Icon name={icon} size={22} color="#F2B705" /></View>
        <View style={{ flex: 1 }}>
          <Text style={styles.heroTitle}>{title}</Text>
          <Text style={styles.heroSub}>{sub}</Text>
        </View>
        {onPress ? <Icon name="chevronRight" size={18} color="#fff" style={{ transform: [{ rotate: open ? '-90deg' : '90deg' }] }} /> : null}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm }}>
        <View style={styles.heroTrack}><View style={[styles.heroFill, { width: `${Math.min(100, pct)}%` }]} /></View>
        <Text style={[T.num, { color: '#fff', fontSize: 13 }]}>{Math.round(pct)}%</Text>
      </View>
    </View>
  );
  if (!onPress) return body;
  return (
    <Tap onPress={() => { haptic.tap(); onPress(); }} scaleTo={0.98} accessibilityRole="button" accessibilityState={{ expanded: !!open }} accessibilityLabel={`${title}, ${sub}`}>
      {body}
    </Tap>
  );
}

function Thumb({ url, kicker, title, seen, onPress }: { url: string; kicker: string; title: string; seen?: boolean; onPress: () => void }) {
  const yt = youtubeId(url);
  return (
    <Tap onPress={onPress} scaleTo={0.98} accessibilityRole="button" accessibilityLabel={t('{n}, ko‘rish', { n: title })}>
      <View style={styles.yt}>
        {yt ? <Image source={`https://i.ytimg.com/vi/${yt}/hqdefault.jpg`} style={StyleSheet.absoluteFill} contentFit="cover" /> : <LinearGradient colors={['#1E2440', '#0E1530']} style={StyleSheet.absoluteFill} />}
        <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.75)']} style={StyleSheet.absoluteFill} />
        {seen ? <View style={styles.seen}><Icon name="check" size={12} color="#fff" weight="bold" /><Text style={styles.seenText}>{t('Ko‘rildi')}</Text></View> : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.md }}>
          <View style={styles.play}><Icon name="play" size={20} color={C.ink} /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.ytKicker}>{kicker}</Text>
            <Text style={styles.ytTitle} numberOfLines={2}>{title}</Text>
          </View>
        </View>
      </View>
    </Tap>
  );
}

function Exercises({ u }: { u: UnitDetail }) {
  const list = u.exercises || [];
  if (!list.length) return <Empty icon="homework" title={t('Mashq hali qo‘shilmagan')} />;
  return (
    <View style={styles.grid}>
      {list.map((e) => {
        const pct = e.pct ?? 0;
        return (
          <View key={e.id} style={styles.cell}>
            <Tap onPress={() => go(`/learn/exercise/${e.id}`)} scaleTo={0.97} accessibilityRole="button" accessibilityLabel={`${e.title}, ${pct}%`}>
              <View style={styles.ex}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Text style={styles.skill}>{SKILL_LABEL[e.skill]}</Text>
                  {pct === 100 ? <Icon name="checkCircle" size={18} color={C.present} /> : <Icon name="play" size={14} color="#7C4DFF" />}
                </View>
                <Text style={[T.body, { fontSize: 15, fontWeight: '700', lineHeight: 20 }]} numberOfLines={2}>{e.title}</Text>
                <Text style={T.tiny}>{e.tasks === 1 ? t('1 ta topshiriq') : t('{n} ta topshiriq', { n: e.tasks })}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 'auto' }}>
                  <View style={styles.exTrack}><View style={[styles.exFill, { width: `${pct}%`, backgroundColor: pct >= 60 ? C.present : C.warn }]} /></View>
                  <Text style={[T.num, { fontSize: 12 }]}>{pct}%</Text>
                </View>
              </View>
            </Tap>
          </View>
        );
      })}
    </View>
  );
}

function Words({ words, readOnly, color }: { words: WordItem[]; readOnly: boolean; color: string }) {
  const [i, setI] = useState(0);
  const [flip, setFlip] = useState(false);
  const [known, setKnown] = useState<Record<number, boolean>>(() => Object.fromEntries(words.map((w) => [w.id, w.known])));
  const w = words[Math.min(i, words.length - 1)];
  const count = Object.values(known).filter(Boolean).length;
  const next = () => {
    setFlip(false);
    setI((x) => (x + 1) % words.length);
  };
  const mark = (v: boolean) => {
    haptic.tap();
    setKnown((k) => ({ ...k, [w.id]: v }));
    lms.markWord(w.id, v).catch(() => notify(t('Saqlab bo‘lmadi'), 'bad'));
    next();
  };
  const img = mediaUrl(w.image);
  return (
    <View style={{ gap: S.md }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={T.small}>{i + 1} / {words.length}</Text>
        <Text style={[T.small, { color: C.present }]}>Bilaman: {count}</Text>
      </View>
      <Tap onPress={() => { haptic.tap(); setFlip((f) => !f); }} scaleTo={0.98} accessibilityRole="button" accessibilityLabel={flip ? w.translation : t('{n}. Tarjimasini ko‘rish uchun bosing', { n: w.word })}>
        <View style={[styles.card, { backgroundColor: flip ? '#fff' : color }]}>
          <Animated.View key={`${w.id}-${flip}`} entering={FadeIn.duration(200)} style={{ alignItems: 'center', gap: S.sm }}>
            {img && !flip ? <Image source={img} style={styles.wimg} contentFit="cover" /> : null}
            <Text style={[styles.word, { color: flip ? C.ink : '#fff' }]}>{flip ? w.translation : w.word}</Text>
            {flip && w.definition ? <Text style={[T.sub, { textAlign: 'center' }]}>{w.definition}</Text> : null}
            {flip && w.example ? <Text style={[T.sub, { textAlign: 'center', fontStyle: 'italic' }]}>“{w.example}”</Text> : null}
            {!flip ? <Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: 13 }}>{t('Bosing — tarjima')}</Text> : null}
          </Animated.View>
          {known[w.id] ? <View style={styles.knownDot}><Icon name="check" size={12} color="#fff" weight="bold" /></View> : null}
        </View>
      </Tap>
      {readOnly ? (
        <Pressable onPress={next} style={[styles.wbtn, { backgroundColor: C.noneSoft }]}><Text style={styles.wbtnText}>{t('Keyingisi')}</Text></Pressable>
      ) : (
        <View style={{ flexDirection: 'row', gap: S.sm }}>
          <Pressable onPress={() => mark(false)} accessibilityRole="button" style={[styles.wbtn, { backgroundColor: C.warnSoft }]}><Text style={[styles.wbtnText, { color: C.warn }]}>{t('Takrorlayman')}</Text></Pressable>
          <Pressable onPress={() => mark(true)} accessibilityRole="button" style={[styles.wbtn, { backgroundColor: C.presentSoft }]}><Text style={[styles.wbtnText, { color: C.present }]}>{t('Bilaman')}</Text></Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: R.lg, padding: S.lg, gap: S.md, overflow: 'hidden' },
  hill: { position: 'absolute', bottom: -60, borderRadius: 999, backgroundColor: '#fff', opacity: 0.14 },
  badge: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  heroTitle: { color: '#fff', fontSize: 19, fontWeight: '800', letterSpacing: -0.3 },
  heroSub: { color: 'rgba(255,255,255,0.82)', fontSize: 13, fontWeight: '600' },
  heroTrack: { flex: 1, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.28)', overflow: 'hidden' },
  heroFill: { height: '100%', borderRadius: 3, backgroundColor: '#fff' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: S.sm },
  cell: { flexBasis: '48%', flexGrow: 1 },
  ex: { minHeight: 132, gap: 6, padding: S.md, borderRadius: R.md, backgroundColor: '#fff' },
  skill: { fontSize: 10.5, fontWeight: '800', letterSpacing: 0.4, textTransform: 'uppercase', color: '#2F5BFF', backgroundColor: '#E6ECFF', paddingHorizontal: 7, paddingVertical: 3, borderRadius: 6, overflow: 'hidden' },
  exTrack: { flex: 1, height: 5, borderRadius: 3, backgroundColor: '#ECEEF5', overflow: 'hidden' },
  exFill: { height: '100%', borderRadius: 3 },
  film: { flexDirection: 'row', alignItems: 'center', gap: S.md, padding: S.lg, borderRadius: R.lg, backgroundColor: '#1E2440' },
  filmIcon: { width: 48, height: 48, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  lockPill: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 28, paddingHorizontal: 10, borderRadius: R.pill, backgroundColor: 'rgba(255,255,255,0.14)' },
  seen: { position: 'absolute', top: S.md, left: S.md, flexDirection: 'row', alignItems: 'center', gap: 4, height: 24, paddingHorizontal: 8, borderRadius: R.pill, backgroundColor: C.present },
  seenText: { color: '#fff', fontSize: 11.5, fontWeight: '800' },
  ytKicker: { color: 'rgba(255,255,255,0.75)', fontSize: 11, fontWeight: '800', letterSpacing: 0.6, textTransform: 'uppercase' },
  card: { minHeight: 260, borderRadius: R.xl, padding: S.xl, alignItems: 'center', justifyContent: 'center', boxShadow: '0 18px 40px -20px rgba(14,21,48,0.45)' },
  wimg: { width: 110, height: 110, borderRadius: 24 },
  word: { fontSize: 32, lineHeight: 38, fontWeight: '800', letterSpacing: -0.6, textAlign: 'center' },
  knownDot: { position: 'absolute', top: S.md, right: S.md, width: 22, height: 22, borderRadius: 11, backgroundColor: C.present, alignItems: 'center', justifyContent: 'center' },
  wbtn: { flex: 1, height: 52, borderRadius: R.md, alignItems: 'center', justifyContent: 'center' },
  wbtnText: { fontSize: 16, fontWeight: '700', color: C.ink },
  yt: { aspectRatio: 16 / 9, borderRadius: R.lg, overflow: 'hidden', backgroundColor: C.ink, justifyContent: 'flex-end', padding: S.md },
  play: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  ytTitle: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
