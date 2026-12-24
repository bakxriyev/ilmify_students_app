import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, AppState, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { request } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { fromKey, monthInText, monthNames, relativeDay, weekday } from '@/lib/format';
import { t } from '@/lib/i18n';
import { useFeatures } from '@/lib/lms';
import { useLoad } from '@/lib/use-load';
import { referralApi, rewardMark } from '@/features/referral/shared';
import { Glass } from '@/ui/Glass';
import { Icon, type IconName } from '@/ui/Icon';
import { haptic, IconTile, Tap, type Tone } from '@/ui/kit';
import { C, S, T } from '@/ui/theme';

/*
 * Booking a support teacher's time (backend: /support-booking). The student picks a teacher, a day and
 * a free slot; the teacher accepts or refuses. The hours, the slot's length and how many fit into it are
 * the center's; a slot that is full shows as taken.
 */
export type Status = 'pending' | 'accepted' | 'rejected' | 'cancelled' | 'expired' | 'done' | 'missed';
export interface Person { id: number; name: string; photo: string | null }
export interface Booking {
  id: number; day: string; start: string; end: string; starts_at: string; ends_at: string; past: boolean; topic: string | null; status: Status;
  reason: string | null; student: Person & { groups: string | null }; teacher: Person;
}
export interface Slot { at: string; start: string; end: string; capacity: number; left: number; state: 'free' | 'full' | 'clash' | 'refused' | 'pending' | 'accepted' }
export interface Mine { enabled: boolean; max_active: number; active: number; teachers: (Person & { mine: boolean; days: { day: string; slots: Slot[] }[] })[]; bookings: Booking[] }
export interface TeacherView {
  enabled: boolean; rules: { id: number }[]; pending: number;
  days: { day: string; slots: { start: string; end: string; capacity: number; bookings: Booking[] }[] }[];
  later: Booking[]; past: Booking[];
}

export const STATUS: Record<Status, { label: string; tone: Tone }> = {
  pending: { label: 'Javob kutilmoqda', tone: 'warn' },
  accepted: { label: 'Qabul qilindi', tone: 'present' },
  rejected: { label: 'Rad etildi', tone: 'absent' },
  cancelled: { label: 'Bekor qilindi', tone: 'none' },
  expired: { label: 'Javobsiz qoldi', tone: 'none' },
  done: { label: 'Bo‘lib o‘tdi', tone: 'present' },
  missed: { label: 'Kelinmadi', tone: 'absent' },
};
export const two = (name: string) => ({ first_name: name.split(' ')[0], last_name: name.split(' ').slice(1).join(' ') });
export const isOpen = (b: Booking) => !b.past && (b.status === 'pending' || b.status === 'accepted');
export const byStart = (x: Booking, y: Booking) => x.starts_at.localeCompare(y.starts_at);

/** The server's message in the interface language; its number, if any, is kept. */
export function errText(e: any): string {
  const m = String(e?.message || 'Xatolik yuz berdi');
  const n = m.match(/\d+/)?.[0];
  return n ? t(m.replace(n, '{n}'), { n }) : t(m);
}

/**
 * Kept fresh while the screen is open: places fill up and answers come. An action's own answer is
 * newer than any look that began before it, so such a look is dropped.
 */
export function useLive<T>(path: string, on = true, every = 20_000) {
  const q = useLoad(() => (on ? request<T>(path) : Promise.resolve(undefined as unknown as T)), [path, on], 3_000);
  const seq = useRef(0);
  const { setData } = q;
  const put = useRef(setData);
  useEffect(() => {
    put.current = setData;
  });
  useFocusEffect(
    useCallback(() => {
      if (!on) return;
      let live = true;
      const look = async () => {
        if (AppState.currentState !== 'active') return;
        const n = ++seq.current;
        const v = await request<T>(path).catch(() => null);
        if (live && v && n === seq.current) put.current(v);
      };
      const id = setInterval(look, every);
      const sub = AppState.addEventListener('change', (s) => s === 'active' && look());
      return () => {
        live = false;
        clearInterval(id);
        sub.remove();
      };
    }, [path, on, every]),
  );
  const act = useCallback(async (p: string, method: 'POST' | 'DELETE', body?: unknown) => {
    seq.current++;
    const v = await request<T>(p, { method, body });
    seq.current++;
    put.current(v);
  }, []);
  /** A quiet look after a refusal: the list on screen was out of date. */
  const look = useCallback(() => {
    const n = ++seq.current;
    request<T>(path)
      .then((v) => n === seq.current && put.current(v))
      .catch(() => {});
  }, [path]);
  return { ...q, act, look };
}

/* ----------------------------------------------------------------- pieces */

export function Days({ days, value, onChange }: { days: { day: string; dim?: boolean; count?: number }[]; value: string; onChange: (d: string) => void }) {
  const { accent } = useMe();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -S.lg }} contentContainerStyle={{ paddingHorizontal: S.lg, gap: S.sm, paddingTop: 5 }}>
      {days.map((x) => {
        const on = x.day === value;
        const d = fromKey(x.day);
        const soft = on ? 'rgba(255,255,255,0.86)' : C.ink3;
        return (
          <Tap
            key={x.day}
            onPress={() => {
              haptic.tap();
              onChange(x.day);
            }}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={relativeDay(x.day)}
            style={[styles.day, { backgroundColor: on ? accent.tint : 'rgba(14,21,48,0.045)' }]}>
            <Text style={{ fontSize: 12, fontWeight: '600', color: soft }}>{weekday(x.day, true)}</Text>
            <Text style={{ fontSize: 21, lineHeight: 25, fontWeight: '800', fontVariant: ['tabular-nums'], color: on ? '#fff' : x.dim ? C.ink3 : C.ink }}>{d.getDate()}</Text>
            <Text style={{ fontSize: 11, fontWeight: '500', color: soft }}>{monthInText((monthNames()[d.getMonth()] ?? '').slice(0, 3))}</Text>
            {x.count ? (
              <View style={styles.count}><Text style={styles.countText}>{x.count}</Text></View>
            ) : null}
          </Tap>
        );
      })}
    </ScrollView>
  );
}

/** A sheet from the bottom that stays above the keyboard. */
export function BottomSheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable style={styles.scrim} onPress={onClose} accessibilityLabel={t('Yopish')} />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, S.lg) + S.sm }]}>
          <View style={styles.grabber} />
          <ScrollView keyboardShouldPersistTaps="handled" style={{ flexGrow: 0 }} contentContainerStyle={{ gap: S.md }}>
            <Text style={T.title} accessibilityRole="header">{title}</Text>
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** The red action on a white sheet, where glass would not look like a button. */
export function Danger({ label, loading, onPress }: { label: string; loading: boolean; onPress: () => void }) {
  return (
    <Tap disabled={loading} onPress={onPress} accessibilityRole="button" accessibilityState={{ disabled: loading, busy: loading }} style={styles.danger}>
      {loading ? <ActivityIndicator color={C.absent} /> : <Text style={{ fontSize: 17, fontWeight: '700', letterSpacing: -0.2, color: C.absent }}>{label}</Text>}
    </Tap>
  );
}

export const Problem = ({ text }: { text: string }) => (
  <View style={styles.err} accessibilityRole="alert">
    <Icon name="error" size={16} color={C.absent} />
    <Text style={{ flex: 1, fontSize: 14, lineHeight: 19, fontWeight: '600', color: C.absent }}>{text}</Text>
  </View>
);

/* ------------------------------------------------------------ home screens */

function Card({ icon, title, text, onPress, color, bg }: { icon: IconName; title: string; text: string; onPress: () => void; color?: string; bg?: string }) {
  const { accent } = useMe();
  return (
    <Tap
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${text}`}>
      <Glass strong style={styles.card}>
        <IconTile icon={icon} color={color ?? accent.deep} bg={bg ?? accent.soft} size={44} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={T.head} numberOfLines={1}>{title}</Text>
          <Text style={T.small} numberOfLines={1}>{text}</Text>
        </View>
        <Icon name="chevronRight" size={15} color={C.ink3} />
      </Glass>
    </Tap>
  );
}

/** On the student's home: the nearest booking (or a way to make one) and the invitation. */
export function StudentTiles() {
  const f = useFeatures();
  const s = useLive<Mine>('/support-booking/me', !!f?.support_booking, 60_000).data;
  const r = useLoad(() => (f?.referral ? referralApi.me() : Promise.resolve(null)), [!!f?.referral], 60_000).data;
  if (!f?.support_booking && !f?.referral) return null;
  const next = s?.enabled ? s.bookings.filter(isOpen).sort(byStart)[0] : undefined;
  const ok = next?.status === 'accepted';
  return (
    <View style={{ gap: S.md }}>
      {f.support_booking ? (
        <Card
          icon="booking"
          color={ok ? C.present : undefined}
          bg={ok ? C.presentSoft : undefined}
          title={next ? `${relativeDay(next.day)}, ${next.start}` : t('Support ustozga yozilish')}
          text={next ? `${next.teacher.name}, ${t(STATUS[next.status].label).toLowerCase()}` : t('Bo‘sh vaqtni o‘zingiz tanlaysiz')}
          onPress={() => router.push('/support' as never)}
        />
      ) : null}
      {f.referral ? (
        <Card icon="invite" title={t('Do‘stni taklif qilish')} text={r?.enabled ? t('Mukofot: {r}', { r: rewardMark(r.reward) }) : t('O‘z havolangiz bilan')} onPress={() => router.push('/referral' as never)} />
      ) : null}
    </View>
  );
}

/** On the teacher's home: requests waiting for an answer, or the nearest accepted booking. */
export function SupportCard() {
  const f = useFeatures();
  const d = useLive<TeacherView>('/support-booking/teacher', !!f?.support_booking, 30_000).data;
  const [now] = useState(() => Date.now());
  if (!d || !f?.support_booking) return null;
  const next = d.days.flatMap((x) => x.slots.flatMap((s) => s.bookings)).find((b) => b.status === 'accepted' && +new Date(b.ends_at) > now);
  return (
    <Card
      icon="booking"
      color={d.pending ? C.warn : undefined}
      bg={d.pending ? C.warnSoft : undefined}
      title={d.pending ? `${d.pending} ta bron javob kutmoqda` : 'Support bron'}
      text={next ? `Keyingisi: ${relativeDay(next.day)}, ${next.start}, ${next.student.name}` : 'Qabul qilingan bron yo‘q'}
      onPress={() => router.push('/support' as never)}
    />
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: S.md, padding: S.lg },
  day: { width: 58, height: 72, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  count: { position: 'absolute', top: -4, right: -4, minWidth: 19, height: 19, borderRadius: 10, paddingHorizontal: 4, borderWidth: 2, borderColor: '#fff', backgroundColor: C.absent, alignItems: 'center', justifyContent: 'center' },
  countText: { color: '#fff', fontSize: 10, fontWeight: '800', fontVariant: ['tabular-nums'] },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(8,12,32,0.42)' },
  sheet: { maxHeight: '88%', width: '100%', maxWidth: 640, alignSelf: 'center', backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: S.sm, paddingHorizontal: S.lg },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: 'rgba(14,21,48,0.16)', marginBottom: S.md },
  danger: { height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: C.absentSoft },
  err: { flexDirection: 'row', alignItems: 'center', gap: S.sm, padding: S.md, borderRadius: 14, backgroundColor: C.absentSoft },
});
