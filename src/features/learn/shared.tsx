import { router, useSegments } from 'expo-router';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import * as ImagePicker from 'expo-image-picker';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { hasSpeaking, useFeatures } from '@/lib/lms';
import { useChild } from '@/features/parent/child-context';
import { Glass } from '@/ui/Glass';
import { Icon, type IconName } from '@/ui/Icon';
import { haptic, IconTile, Tap } from '@/ui/kit';
import { C, R, S, T } from '@/ui/theme';
import { t } from '@/lib/i18n';

/** Push one of the learn screens (route types regenerate on the next `expo start`). */
export const go = (href: string) => router.push(href as never);

/** True when the screen is a bottom tab (no back button), false when pushed on the stack. */
export function useInTab() {
  const seg = useSegments() as string[];
  return seg[0] === 'student' || seg[0] === 'parent';
}

/** Whose data a screen shows: the signed-in student, or a parent's chosen child. */
export function useLearner() {
  const { role } = useAuth();
  const { child, loading } = useChild();
  const isParent = role === 'parent';
  return { isParent, isStudent: role === 'student', ready: !isParent || !loading, studentId: isParent ? child?.id : undefined, childName: child?.first_name };
}

type Tile = { href: string; label: string; hint: string; icon: IconName; color: string; bg: string };

/** Entry tiles for the sections the super admin switched on for this center. */
export function LearnStrip() {
  const f = useFeatures();
  const { role } = useAuth();
  if (!f) return null;
  const tiles: Tile[] = [];
  const teacher = role === 'teacher';
  if (f.homework_mode === 'units' && !teacher) tiles.push({ href: '/learn', label: t('Darslar'), hint: t('Unitlar'), icon: 'layers', color: '#2F5BFF', bg: '#E6ECFF' });
  if (f.homework_mode === 'simple') tiles.push({ href: '/learn/homework', label: t('Uy vazifasi'), hint: teacher ? t('Berish, baholash') : t('Topshirish'), icon: 'homework', color: '#7C4DFF', bg: '#EFE8FF' });
  if (f.homework_mode !== 'off') tiles.push({ href: '/learn/journal', label: t('Jurnal'), hint: t('Baholar'), icon: 'table', color: '#0EA597', bg: '#DDF6F2' });
  if (teacher && f.homework_mode === 'units') tiles.push({ href: '/learn/reviews', label: t('Tekshirish'), hint: 'Javoblar', icon: 'mic', color: '#E5384F', bg: '#FDE3E7' });
  if (f.coins && !teacher) tiles.push({ href: '/learn/market', label: t('Coin market'), hint: t('Sovg‘alar'), icon: 'bag', color: '#D98A00', bg: '#FFF1D6' });
  if (role === 'student' && hasSpeaking(f)) tiles.push({ href: '/speaking', label: 'Speaking', hint: t('Jonli suhbat'), icon: 'mic', color: '#B0461A', bg: '#FFE7DA' });
  if (role === 'student') tiles.push({ href: '/live-map', label: t('Xarita'), hint: t('Kim qayerda'), icon: 'map', color: '#2F5BFF', bg: '#E6ECFF' });
  if (!tiles.length) return null;
  return (
    <View style={styles.grid}>
      {tiles.map((t) => (
        <View key={t.href} style={styles.tileWrap}>
          <Tap
            onPress={() => {
              haptic.tap();
              go(t.href);
            }}
            accessibilityRole="button"
            accessibilityLabel={t.label}>
            <Glass radius={R.lg} strong style={styles.tile}>
              <IconTile icon={t.icon} color={t.color} bg={t.bg} size={40} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={T.head} numberOfLines={1}>{t.label}</Text>
                <Text style={T.small} numberOfLines={1}>{t.hint}</Text>
              </View>
            </Glass>
          </Tap>
        </View>
      ))}
    </View>
  );
}

export function Card({ children, style, pad = S.lg }: { children: ReactNode; style?: ViewStyle; pad?: number }) {
  return (
    <Glass radius={R.lg} strong style={[{ padding: pad, gap: S.md }, style]}>
      {children}
    </Glass>
  );
}

/** Bottom sheet built on the system modal. */
export function Sheet({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} accessibilityLabel={t('Yopish')} />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + S.lg }]}>
        <View style={styles.sheetHead}>
          <Text style={[T.title, { flex: 1 }]} numberOfLines={2}>{t(title)}</Text>
          <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('Yopish')} style={styles.close}>
            <Icon name="close" size={16} color={C.ink2} />
          </Pressable>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: S.md, paddingBottom: S.md }}>{children}</ScrollView>
      </View>
    </Modal>
  );
}

export function Chips<K extends string | number>({ value, items, onChange, tint }: { value: K | null; items: { key: K; label: string }[]; onChange: (k: K) => void; /** Where the accent would vanish, as on the header. */ tint?: string }) {
  const { accent } = useAuth();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -S.lg }} contentContainerStyle={{ paddingHorizontal: S.lg, gap: S.sm }}>
      {items.map((it) => {
        const on = it.key === value;
        return (
          <Tap key={String(it.key)} onPress={() => onChange(it.key)} accessibilityRole="tab" accessibilityState={{ selected: on }}>
            <View style={[styles.chip, on ? { backgroundColor: tint ?? accent.tint } : { backgroundColor: 'rgba(255,255,255,0.8)' }]}>
              <Text style={[styles.chipText, { color: on ? '#fff' : C.ink2 }]}>{t(it.label)}</Text>
            </View>
          </Tap>
        );
      })}
    </ScrollView>
  );
}

export const UNIT_BG: Record<string, string> = { green: '#1f9d6b', purple: '#7a4fd6', navy: '#22346b', brown: '#8a5a3c', orange: '#e07a1f', teal: '#138a8a', red: '#d6453d', blue: '#2f6fe0' };

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: S.sm },
  tileWrap: { flexBasis: '48%', flexGrow: 1 },
  tile: { flexDirection: 'row', alignItems: 'center', gap: S.md, padding: S.md, minHeight: 68 },
  scrim: { flex: 1, backgroundColor: 'rgba(8,12,30,0.4)' },
  sheet: { maxHeight: '90%', backgroundColor: '#fff', borderTopLeftRadius: R.xl, borderTopRightRadius: R.xl, paddingHorizontal: S.lg, paddingTop: S.lg },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: S.md, marginBottom: S.md },
  close: { width: 32, height: 32, borderRadius: 16, backgroundColor: C.noneSoft, alignItems: 'center', justifyContent: 'center' },
  chip: { height: 36, paddingHorizontal: S.lg, borderRadius: R.pill, alignItems: 'center', justifyContent: 'center' },
  chipText: { fontSize: 14, fontWeight: '700' },
  toastWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: 1000 },
  toast: { flexDirection: 'row', alignItems: 'center', gap: S.sm, maxWidth: 360, paddingHorizontal: S.lg, paddingVertical: S.md, borderRadius: R.pill, backgroundColor: '#fff', boxShadow: '0 12px 30px -12px rgba(14,21,48,0.35)' },
});

/* ------------------------------------------------------------------ toast */

type ToastMsg = { id: number; text: string; tone: 'ok' | 'bad' | 'coin' | 'info' };
let pushToast: ((m: ToastMsg) => void) | null = null;
/** Short message at the top of the screen; works from anywhere. */
export const notify = (text: string, tone: ToastMsg['tone'] = 'info') => pushToast?.({ id: Date.now() + Math.random(), text: t(text), tone });

export function ToastHost() {
  const insets = useSafeAreaInsets();
  const [msg, setMsg] = useState<ToastMsg | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    pushToast = (m) => {
      if (timer.current) clearTimeout(timer.current);
      setMsg(m);
      if (m.tone === 'coin' || m.tone === 'ok') haptic.success();
      timer.current = setTimeout(() => setMsg(null), 2200);
    };
    return () => {
      pushToast = null;
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);
  if (!msg) return null;
  const col = msg.tone === 'bad' ? C.absent : msg.tone === 'ok' ? C.present : msg.tone === 'coin' ? C.warn : C.ink;
  return (
    <Animated.View key={msg.id} entering={FadeInUp.duration(220)} exiting={FadeOutUp.duration(160)} pointerEvents="none" style={[styles.toastWrap, { top: insets.top + S.sm }]}>
      <View style={styles.toast} accessibilityLiveRegion="polite">
        <Icon name={msg.tone === 'bad' ? 'xCircle' : msg.tone === 'coin' ? 'coin' : 'checkCircle'} size={18} color={col} />
        <Text style={[T.head, { fontSize: 15 }]} numberOfLines={2}>{msg.text}</Text>
      </View>
    </Animated.View>
  );
}

/** The teacher's groups (main and support), for pickers. */
export function useTeacherGroups() {
  const { role, user } = useAuth();
  const [groups, setGroups] = useState<{ id: number; name: string }[] | null>(null);
  useEffect(() => {
    if (role !== 'teacher' || !user) return;
    let live = true;
    api
      .teacherGroups(user.id)
      .then((r) => live && setGroups([...(r.main_groups || []), ...(r.support_groups || [])].map((g) => ({ id: Number(g.id), name: g.name }))))
      .catch(() => live && setGroups([]));
    return () => {
      live = false;
    };
  }, [role, user]);
  return groups;
}

/** Photos from the library or camera, as files for FormData. */
export async function pickPhotos(camera = false): Promise<{ uri: string; name: string; type: string }[]> {
  const opts = { mediaTypes: ['images'] as ImagePicker.MediaType[], quality: 0.75, allowsMultipleSelection: !camera, selectionLimit: 6 };
  if (camera) {
    const p = await ImagePicker.requestCameraPermissionsAsync();
    if (!p.granted) {
      notify('Kameraga ruxsat bering', 'bad');
      return [];
    }
  }
  const res = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  if (res.canceled) return [];
  return res.assets.map((a, i) => ({ uri: a.uri, name: a.fileName || `photo-${Date.now()}-${i}.jpg`, type: a.mimeType || 'image/jpeg' }));
}
