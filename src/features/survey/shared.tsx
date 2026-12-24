import { router, useFocusEffect } from 'expo-router';
import { Image } from 'expo-image';
import { useCallback, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { request } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { clock, dayKey, dayLabel, monthNames, todayKey } from '@/lib/format';
import { useFeatures } from '@/lib/lms';
import { storage } from '@/lib/storage';
import { useLoad } from '@/lib/use-load';
import { Glass } from '@/ui/Glass';
import { Icon } from '@/ui/Icon';
import { haptic, Pill, Tap } from '@/ui/kit';
import { C, S, T } from '@/ui/theme';
import { t } from '@/lib/i18n';

/*
 * The monthly anonymous questionnaire about teachers (backend: /teacher-survey). A student gives stars
 * and a few words on the /rate window and never sees results; a teacher sees their stars, place and
 * comments of every month on /rating, live while the questionnaire runs.
 */
export type TRole = 'main' | 'support';
export interface Rated { teacher_id: number; role: TRole; first_name: string; last_name: string; photo: string | null }
export interface MySurvey {
  enabled: boolean; open: boolean; done: boolean; coins: number;
  round: { id: number; year: number; month: number; starts_at: string; ends_at: string } | null;
  teachers: (Rated & { groups: string })[];
}
export interface MyResult { role: TRole; votes: number; enough: boolean; avg: number | null; place: number | null; dist: number[] | null; total: number; comments: string[] }
export interface Ranking {
  enabled: boolean; open: boolean; min_votes: number;
  next: { year: number; month: number; starts_at: string; ends_at: string } | null;
  round: { id: number; year: number; month: number; live: boolean } | null;
  rounds: { id: number; year: number; month: number; live: boolean }[];
  history: { id: number; year: number; month: number; role: TRole; votes: number; avg: number; place: number; total: number }[];
  mine: MyResult[];
  ranking: (Rated & { votes: number; avg: number; place: number; me: boolean })[];
}

export const GOLD = '#F5B301';
export const EMPTY_STAR = '#DDE1EC';
export const ROLE: Record<TRole, string> = { main: 'Asosiy ustoz', support: 'Support ustoz' };
export const month = (m: number) => monthNames()[m - 1] ?? '';
export const moment = (iso: string) => `${dayLabel(dayKey(new Date(iso)))}, ${clock(iso)}`;

export const surveyApi = {
  me: () => request<MySurvey>('/teacher-survey/me'),
  send: (round_id: number, votes: { teacher_id: number; role: TRole; stars: number; comment: string }[]) =>
    request<{ coins: number }>('/teacher-survey/me', { method: 'POST', body: { round_id, votes, via: 'app' } }),
  /** Without a month: the running questionnaire once it has something to show, else the last one. */
  teacher: (round?: number | null) => request<Ranking>(`/teacher-survey/teacher${round ? `?round=${round}` : ''}`),
};

/** A filled star, the same on iPhone, Android and web (Material's own is an outline). */
export const Star = ({ size, color = GOLD }: { size: number; color?: string }) => (
  <Image source={require('../../../assets/brand/star.png')} style={{ width: size, height: size }} tintColor={color} accessible={false} />
);

/** 4.3 stars as four full ones and a third of the fifth. */
export function Stars({ value, size = 18 }: { value: number; size?: number }) {
  const row = (color: string) => (
    <View style={{ flexDirection: 'row', width: size * 5 }}>
      {[1, 2, 3, 4, 5].map((n) => <Star key={n} size={size} color={color} />)}
    </View>
  );
  return (
    <View style={{ width: size * 5 }} accessible accessibilityLabel={`${value.toFixed(1)} / 5`}>
      {row(EMPTY_STAR)}
      <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: size * value, overflow: 'hidden' }}>{row(GOLD)}</View>
    </View>
  );
}

/** The day the student last saw the window, so it does not open by itself twice. */
export const seenKey = (user?: string | number, round?: number) => `ilmify.survey.${user}.${round}`;

/** Opens the window by itself once a day, and keeps a card on the home screen until the student takes part. */
export function SurveyCard() {
  const { user } = useAuth();
  const f = useFeatures();
  const on = !!f?.teacher_survey;
  const q = useLoad(() => (on ? surveyApi.me() : Promise.resolve(null)), [on], 1000);
  const d = q.data;
  const ask = !!d?.open && !d.done && d.teachers.length > 0;
  const key = seenKey(user?.id, d?.round?.id);
  const busy = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (!ask || busy.current) return;
      busy.current = true;
      let live = true;
      // After the home screen has settled, so the window visibly comes over it.
      const id = setTimeout(async () => {
        const seen = await storage.get(key).catch(() => todayKey());
        if (!live || seen === todayKey()) return;
        await storage.set(key, todayKey()).catch(() => {});
        if (live) router.push('/rate' as never);
      }, 900);
      return () => {
        live = false;
        busy.current = false;
        clearTimeout(id);
      };
    }, [ask, key]),
  );
  if (!ask || !d?.round) return null;
  return (
    <Tap
      onPress={() => {
        haptic.tap();
        router.push('/rate' as never);
      }}
      accessibilityRole="button"
      accessibilityLabel={t('Ustozlaringizni baholang')}>
      <Glass strong style={styles.card}>
        <View style={styles.tile}><Star size={28} /></View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={T.head}>{t('Ustozlaringizni baholang')}</Text>
          <Text style={T.small}>{t('Anonim, {d} gacha', { d: dayLabel(dayKey(new Date(d.round.ends_at))) })}</Text>
        </View>
        {d.coins ? <Pill tone="warn" icon="coin" label={`+${d.coins}`} style={{ alignSelf: 'center' }} /> : <Icon name="chevronRight" size={15} color={C.ink3} />}
      </Glass>
    </Tap>
  );
}

/** On the teacher's home screen: their stars and place. */
export function RatingCard() {
  const f = useFeatures();
  const on = !!f?.teacher_survey;
  const q = useLoad(() => (on ? surveyApi.teacher() : Promise.resolve(null)), [on], 60_000);
  const d = q.data;
  if (!d?.enabled || !d.round) return null;
  const m = d.mine.find((x) => x.enough);
  const name = `${month(d.round.month)} oyi`;
  const live = d.round.live;
  return (
    <Tap onPress={() => router.push('/rating' as never)} accessibilityRole="button" accessibilityLabel="Ustozlar reytingi">
      <Glass strong style={styles.card}>
        <View style={styles.tile}><Star size={28} /></View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={T.head} numberOfLines={2}>{m ? `${m.place}-o‘rin, ${m.avg!.toFixed(1)} yulduz` : 'Ustozlar reytingi'}</Text>
          <Text style={T.small}>
            {m ? (live ? `${name}, hozirgi holat, ${m.votes} ta baho` : `${name} natijasi, ${m.votes} ta baho`) : live ? `${name}: natijangiz ${d.min_votes} ta bahodan keyin ko‘rinadi` : `${name}da sizga baho kam berilgan`}
          </Text>
        </View>
        {live ? <LiveMark /> : <Icon name="chevronRight" size={15} color={C.ink3} />}
      </Glass>
    </Tap>
  );
}

export const LiveMark = () => (
  <View style={styles.live}>
    <View style={styles.dot} />
    <Text style={styles.liveText}>Jonli</Text>
  </View>
);

const styles = StyleSheet.create({
  tile: { width: 46, height: 46, borderRadius: 15, backgroundColor: C.warnSoft, alignItems: 'center', justifyContent: 'center' },
  live: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 24, borderRadius: 12, paddingHorizontal: 10, backgroundColor: C.presentSoft },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: C.present },
  liveText: { fontSize: 12, fontWeight: '700', color: C.present },
  card: { flexDirection: 'row', alignItems: 'center', gap: S.md, padding: S.lg },
});
