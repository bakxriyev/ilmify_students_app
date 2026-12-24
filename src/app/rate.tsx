import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import Animated, { FadeIn, FadeInDown, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApiError, fileUrl } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { fullName, todayKey } from '@/lib/format';
import { storage } from '@/lib/storage';
import { useLoad } from '@/lib/use-load';
import { TopBar } from '@/features/shared/TopBar';
import { EMPTY_STAR, moment, month, ROLE, seenKey, Star, surveyApi, type MySurvey, type Rated } from '@/features/survey/shared';
import { Backdrop, Glass } from '@/ui/Glass';
import { Icon } from '@/ui/Icon';
import { Avatar, Button, Empty, ErrorBox, haptic, Loading } from '@/ui/kit';
import { C, R, S, T } from '@/ui/theme';
import { t } from '@/lib/i18n';

const COMMENT_MAX = 300;
const WORDS = ['', 'Yomon', 'Qoniqarsiz', 'O‘rtacha', 'Yaxshi', 'A’lo'];
const keyOf = (x: Rated) => `${x.role}:${x.teacher_id}`;
const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** The window where a student rates their teachers, anonymously and once a month. */
export default function Rate() {
  const insets = useSafeAreaInsets();
  const { accent, id } = useMe();
  const q = useLoad(() => surveyApi.me(), [], 24 * 3600_000);
  const d = q.data;
  const r = d?.round;
  // Seen here, maybe from a notification: the home screen does not open it again today.
  const seen = d?.open && r ? seenKey(id, r.id) : null;
  useEffect(() => {
    if (seen) storage.set(seen, todayKey()).catch(() => {});
  }, [seen]);
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Backdrop accent={accent.tint} glow={accent.glow} />
      <KeyboardAwareScrollView
        bottomOffset={S.xl}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        contentContainerStyle={{ padding: S.lg, paddingTop: Platform.OS === 'ios' ? S.lg : insets.top + S.md, gap: S.lg, paddingBottom: insets.bottom + S.xxl }}>
        <TopBar title={t('Ustozni baholash')} subtitle={r ? t('{m} oyi', { m: month(r.month) }) : undefined} close />
        {q.loading ? (
          <Loading />
        ) : !d ? (
          <ErrorBox message={q.error ?? ''} onRetry={q.reload} />
        ) : !d.enabled || !r ? (
          <Empty icon="star" title={t('So‘rovnoma yoqilmagan')} text={t('O‘quv markazingiz yoqsa, ustozlaringizni shu yerda baholaysiz.')} />
        ) : d.done ? (
          <Empty icon="checkCircle" title={t('Siz bu oy ustozlaringizni baholagansiz')} text={t('Rahmat! Keyingi oy yana so‘raymiz.')} />
        ) : !d.open ? (
          <Empty icon="clock" title={t('So‘rovnoma hozir yopiq')} text={t('Keyingisi {d} da ochiladi.', { d: moment(r.starts_at) })} />
        ) : d.teachers.length ? (
          <Flow me={d} />
        ) : (
          <Empty icon="star" title={t('Baholanadigan ustoz yo‘q')} text={t('Guruhingizga hali ustoz biriktirilmagan.')} />
        )}
      </KeyboardAwareScrollView>
    </View>
  );
}

function BigStar({ on, n, onPress, disabled }: { on: boolean; n: number; onPress: () => void; disabled: boolean }) {
  const still = useReducedMotion();
  const v = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    v.set(still ? withTiming(on ? 1 : 0, { duration: 120 }) : on ? withSpring(1, { damping: 13, stiffness: 320 }) : withTiming(0, { duration: 140 }));
  }, [on, still, v]);
  const a = useAnimatedStyle(() => ({ opacity: Math.min(1, v.value * 1.4), transform: [{ scale: still ? 1 : 0.7 + 0.3 * v.value }] }));
  return (
    <Pressable onPress={onPress} disabled={disabled} hitSlop={{ top: 8, bottom: 8 }} accessibilityRole="radio" accessibilityState={{ checked: on, disabled }} accessibilityLabel={`${n}, ${t(WORDS[n])}`} style={styles.star}>
      <Star size={48} color={EMPTY_STAR} />
      <Animated.View style={[styles.starOn, a]}><Star size={48} /></Animated.View>
    </Pressable>
  );
}

function Flow({ me }: { me: MySurvey }) {
  const { accent } = useMe();
  const list = me.teachers;
  const [i, setI] = useState(0);
  const [picks, setPicks] = useState<Record<string, { stars: number; comment: string }>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [end, setEnd] = useState<{ coins: number; already?: boolean } | null>(null);
  const x = list[i];
  const p = picks[keyOf(x)] ?? { stars: 0, comment: '' };
  const last = i === list.length - 1;
  const set = (v: Partial<typeof p>) => {
    setErr(null);
    setPicks((s) => ({ ...s, [keyOf(x)]: { ...p, ...v } }));
  };
  const rated = (skip?: string) => list.filter((y) => keyOf(y) !== skip && (picks[keyOf(y)]?.stars ?? 0) > 0);

  const send = async (skip?: string) => {
    if (busy) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await surveyApi.send(me.round!.id, rated(skip).map((y) => ({ teacher_id: y.teacher_id, role: y.role, ...picks[keyOf(y)] })));
      haptic.success();
      setEnd({ coins: r.coins });
    } catch (e: any) {
      if (e instanceof ApiError && e.status === 409) setEnd({ coins: 0, already: true });
      else {
        haptic.warn();
        setErr(e?.message ? t(e.message) : t('Yuborilmadi. Internetni tekshirib, qayta urinib ko‘ring.'));
      }
    } finally {
      setBusy(false);
    }
  };

  if (end)
    return (
      <Glass radius={R.xl} strong style={styles.done}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 52 }}>
          {[0, 7, 11, 7, 0].map((up, n) => <Falling key={n} n={n} up={up} />)}
        </View>
        <Text style={[T.title, { textAlign: 'center' }]} accessibilityLiveRegion="polite">{end.already ? t('Siz allaqachon baholagansiz') : t('Rahmat, qabul qilindi')}</Text>
        <Text style={[T.sub, { textAlign: 'center' }]}>
          {end.coins ? `${t('Hisobingizga {n} coin qo‘shildi.', { n: end.coins })} ` : ''}
          {t('Fikringiz anonim saqlandi.')}
        </Text>
        <View style={{ alignSelf: 'stretch', marginTop: S.md }}><Button label={t('Yopish')} onPress={close} /></View>
      </Glass>
    );

  return (
    <Glass radius={R.xl} strong style={{ padding: S.xl, gap: S.lg }}>
      {list.length > 1 ? (
        <View style={styles.steps}>
          {list.map((y, n) => {
            const s = picks[keyOf(y)]?.stars ?? 0;
            return (
              <Pressable key={keyOf(y)} disabled={busy} onPress={() => setI(n)} accessibilityRole="button" accessibilityLabel={fullName(y)} accessibilityState={{ selected: n === i }} style={[styles.step, { borderColor: n === i ? accent.tint : 'transparent', opacity: n === i || s ? 1 : 0.6 }]}>
                <Avatar uri={fileUrl(y.photo, 'teachers')} person={y} size={38} />
                {s ? <View style={styles.stepNum}><Text style={styles.stepNumText}>{s}</Text></View> : null}
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <Animated.View key={keyOf(x)} entering={FadeIn.duration(200)} style={{ alignItems: 'center', gap: 2 }}>
        <Avatar uri={fileUrl(x.photo, 'teachers')} person={x} size={108} />
        <Text style={[T.title, { textAlign: 'center', marginTop: S.md }]} numberOfLines={2}>{fullName(x)}</Text>
        <Text style={[T.small, { textAlign: 'center' }]} numberOfLines={2}>{t(ROLE[x.role])}, {x.groups}</Text>
        <View style={styles.stars} accessibilityRole="radiogroup" accessibilityLabel={t('Yulduz bering')}>
          {[1, 2, 3, 4, 5].map((n) => (
            <BigStar
              key={n}
              n={n}
              on={n <= p.stars}
              disabled={busy}
              onPress={() => {
                haptic.light();
                set({ stars: n });
              }}
            />
          ))}
        </View>
        <Text style={[T.head, { fontSize: 15, color: p.stars ? C.ink : C.ink3 }]} accessibilityLiveRegion="polite">{p.stars ? t(WORDS[p.stars]) : t('Yulduzni bosing')}</Text>
      </Animated.View>

      <View style={{ gap: 6 }}>
        <View style={styles.label}>
          <Text style={[T.small, { fontWeight: '600', color: C.ink2, flex: 1 }]}>{t('Ustoz haqida qisqacha (ixtiyoriy)')}</Text>
          <Text style={[T.tiny, { fontVariant: ['tabular-nums'] }]}>{p.comment.length} / {COMMENT_MAX}</Text>
        </View>
        <TextInput
          key={keyOf(x)}
          multiline
          maxLength={COMMENT_MAX}
          value={p.comment}
          editable={!busy}
          onChangeText={(comment) => set({ comment })}
          placeholder={t('Nimasi yoqadi, nimani yaxshilasa bo‘ladi?')}
          placeholderTextColor={C.ink3}
          accessibilityLabel={t('Ustoz haqida qisqacha (ixtiyoriy)')}
          style={styles.input}
        />
        <View style={styles.anon}>
          <Icon name="lock" size={13} color={C.ink3} />
          <Text style={[T.small, { flex: 1 }]}>{t('Anonim: ismingiz ustozga ham, administratorga ham ko‘rinmaydi.')}</Text>
        </View>
      </View>

      {err ? (
        <Animated.View entering={FadeInDown.duration(180)} style={styles.err}>
          <Icon name="error" size={16} color={C.absent} />
          <Text style={styles.errText}>{err}</Text>
        </Animated.View>
      ) : null}
      <View style={{ gap: S.xs }}>
        <Button label={last ? t('Yuborish') : t('Keyingi ustoz')} disabled={!p.stars} loading={busy} onPress={() => (last ? send() : setI(i + 1))} />
        {last && p.stars ? <Text style={[T.small, { textAlign: 'center', marginTop: 4 }]}>{t('Yuborilgach, o‘zgartirib bo‘lmaydi')}</Text> : null}
        {!p.stars && (!last || rated(keyOf(x)).length > 0) ? (
          <Button kind="quiet" disabled={busy} label={last ? t('Baholamasdan yuborish') : t('Bu ustozni baholamayman')} onPress={() => (last ? send(keyOf(x)) : setI(i + 1))} />
        ) : null}
      </View>
    </Glass>
  );
}

/** One of the five stars that land when the answer is accepted. */
function Falling({ n, up }: { n: number; up: number }) {
  const still = useReducedMotion();
  const v = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (!still) v.set(withDelay(n * 50, withSpring(1, { damping: 12, stiffness: 260 })));
  }, [n, still, v]);
  const a = useAnimatedStyle(() => ({ opacity: Math.min(1, v.value * 2), transform: [{ translateY: -up }, { scale: 0.6 + 0.4 * v.value }] }));
  return <Animated.View style={a}><Star size={42} /></Animated.View>;
}

const styles = StyleSheet.create({
  done: { padding: S.xxl, alignItems: 'center', gap: S.sm },
  steps: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  step: { padding: 2, borderRadius: 24, borderWidth: 2 },
  stepNum: { position: 'absolute', right: -3, bottom: -3, minWidth: 19, height: 19, borderRadius: 10, borderWidth: 2, borderColor: '#fff', backgroundColor: C.present, alignItems: 'center', justifyContent: 'center' },
  stepNumText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  stars: { flexDirection: 'row', width: '100%', maxWidth: 270, marginTop: S.md, marginBottom: 2 },
  star: { flex: 1, height: 50, alignItems: 'center', justifyContent: 'center' },
  starOn: { position: 'absolute' },
  label: { flexDirection: 'row', alignItems: 'center', gap: S.sm },
  input: { minHeight: 92, maxHeight: 160, borderRadius: R.md, backgroundColor: C.bg, paddingHorizontal: S.lg, paddingTop: S.md, paddingBottom: S.md, fontSize: 16, lineHeight: 22, color: C.ink, textAlignVertical: 'top' },
  anon: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  err: { flexDirection: 'row', alignItems: 'center', gap: S.sm, padding: S.md, borderRadius: R.sm, backgroundColor: C.absentSoft },
  errText: { flex: 1, fontSize: 14, fontWeight: '600', color: C.absent },
});
