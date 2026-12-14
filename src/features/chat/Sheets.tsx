import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { chatApi, msgId, sameUser, type ChatMessage, type ReadReceipt } from '@/lib/chat';
import { Icon } from '@/ui/Icon';
import { C, S, T } from '@/ui/theme';
import { PersonAvatar } from './look';
import { photoOf, when, type Accent } from './util';
import { t as tr } from '@/lib/i18n';

export function Sheet({ open, onClose, children, tall }: { open: boolean; onClose: () => void; children: ReactNode; tall?: boolean }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      {open ? (
        <View style={StyleSheet.absoluteFill}>
          <Animated.View entering={FadeIn.duration(160)} style={[StyleSheet.absoluteFill, styles.scrim]}>
            <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={tr('Yopish')} />
          </Animated.View>
          <Animated.View
            entering={SlideInDown.springify().damping(24).stiffness(240)}
            style={[styles.sheet, { paddingBottom: insets.bottom + S.md }, tall && { height: '78%' }]}>
            <View style={styles.grabber} />
            {children}
          </Animated.View>
        </View>
      ) : null}
    </Modal>
  );
}

type Person = { key: string; id: number | string; name: string; type: string; photo: string | null; seen: string | null; emoji: string | null; reactedAt: string | null };

/**
 * Telegram's "seen by / reacted" list: everyone who reacted (with the emoji and when) and,
 * for the sender and the group's teachers, everyone who has seen it and when.
 * `filter` opens it on one emoji, as when a reaction chip is held.
 */
export function PeopleSheet({
  m,
  me,
  accent,
  canSeeReads,
  filter: initial,
  onClose,
}: {
  m: ChatMessage | null;
  me: { id: string; type: string };
  accent: Accent;
  canSeeReads: boolean;
  filter?: string | null;
  onClose: () => void;
}) {
  const [reads, setReads] = useState<ReadReceipt[] | null>(null);
  const [error, setError] = useState(false);
  const [filter, setFilter] = useState<string | null>(initial ?? null);

  // The parent keys this sheet by message, so state starts fresh for each one.
  useEffect(() => {
    if (!m || !canSeeReads || Number.isNaN(msgId(m.id))) return;
    let alive = true;
    chatApi
      .reads(m.id)
      .then((r) => alive && setReads(r))
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, [m, canSeeReads]);

  const people = useMemo<Person[]>(() => {
    if (!m) return [];
    const out = new Map<string, Person>();
    for (const r of m.reactions ?? []) {
      const k = `${r.user_type}-${r.user_id}`;
      out.set(k, { key: k, id: r.user_id, name: r.user_name, type: r.user_type, photo: null, seen: null, emoji: r.emoji, reactedAt: r.created_at ?? null });
    }
    for (const r of reads ?? []) {
      const k = `${r.user_type}-${r.user_id}`;
      const cur = out.get(k);
      out.set(k, { key: k, id: r.user_id, name: r.name || cur?.name || '', type: r.user_type, photo: r.photo, seen: r.read_at, emoji: cur?.emoji ?? null, reactedAt: cur?.reactedAt ?? null });
    }
    // Reactions first, newest first; then views, newest first.
    const t = (x: string | null) => (x ? new Date(x).getTime() : 0);
    return [...out.values()].sort((a, b) => Number(!!b.emoji) - Number(!!a.emoji) || t(b.reactedAt ?? b.seen) - t(a.reactedAt ?? a.seen));
  }, [m, reads]);

  if (!m) return <Sheet open={false} onClose={onClose}>{null}</Sheet>;

  const counts = new Map<string, number>();
  for (const r of m.reactions ?? []) counts.set(r.emoji, (counts.get(r.emoji) ?? 0) + 1);
  const shown = filter ? people.filter((p) => p.emoji === filter) : people;
  const reactionTotal = m.reactions?.length ?? 0;
  const loadingReads = canSeeReads && !reads && !error;

  const chip = (key: string | null, label: ReactNode, count?: number) => {
    const on = filter === key;
    return (
      <Pressable
        key={key ?? 'all'}
        onPress={() => setFilter(key)}
        style={[styles.chip, { backgroundColor: on ? accent.tint : C.bg }]}
        accessibilityRole="tab"
        accessibilityState={{ selected: on }}>
        {typeof label === 'string' ? <Text style={[styles.chipText, on && { color: '#fff' }]}>{label}</Text> : label}
        {count != null ? <Text style={[styles.chipText, on && { color: '#fff' }]}>{count}</Text> : null}
      </Pressable>
    );
  };

  const summary = [
    canSeeReads ? (reads ? tr('{n} ko‘rgan', { n: reads.length }) : error ? null : tr('yuklanmoqda…')) : null,
    reactionTotal ? tr('{n} reaksiya', { n: reactionTotal }) : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Sheet open onClose={onClose} tall={people.length > 6}>
      <View style={{ paddingHorizontal: S.lg, gap: 2, marginBottom: S.md }}>
        <Text style={T.title}>{canSeeReads && !filter ? tr('Ko‘rganlar') : tr('Reaksiyalar')}</Text>
        {summary ? <Text style={T.small}>{summary}</Text> : null}
      </View>
      {counts.size ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={{ flexGrow: 0 }}>
          {chip(null, tr('Hammasi'), canSeeReads ? undefined : reactionTotal)}
          {[...counts.entries()].map(([e, n]) => chip(e, <Text style={{ fontSize: 16 }}>{e}</Text>, n))}
        </ScrollView>
      ) : null}
      <FlatList
        data={shown}
        keyExtractor={(x) => x.key}
        style={{ flexGrow: 0 }}
        ListEmptyComponent={
          loadingReads ? (
            <ActivityIndicator color={accent.tint} style={{ margin: S.xl }} />
          ) : (
            <Text style={[T.small, { textAlign: 'center', padding: S.xl }]}>{error ? tr('Yuklab bo‘lmadi') : tr('Hali hech kim ko‘rmagan')}</Text>
          )
        }
        renderItem={({ item }) => {
          const self = sameUser(item.id, item.type, me.id, me.type);
          return (
            <View style={styles.row}>
              <PersonAvatar name={item.name || '?'} uri={photoOf(item.type, item.photo)} size={42} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[T.body, { fontWeight: '600' }]} numberOfLines={1}>
                  {item.name || tr('Foydalanuvchi')}
                  {self ? <Text style={T.small}> ({tr('siz')})</Text> : null}
                </Text>
                <View style={styles.sub}>
                  {item.emoji && item.reactedAt ? (
                    <Text style={T.small} numberOfLines={1}>
                      {tr('{n} da bosgan', { n: when(item.reactedAt) })}
                    </Text>
                  ) : item.seen ? (
                    <>
                      <Icon name="checkAll" size={13} color={accent.tint} />
                      <Text style={T.small} numberOfLines={1}>
                        {tr('{n} da ko‘rgan', { n: when(item.seen) })}
                      </Text>
                    </>
                  ) : null}
                </View>
              </View>
              {item.emoji ? <Text style={styles.emoji}>{item.emoji}</Text> : null}
            </View>
          );
        }}
      />
    </Sheet>
  );
}

/** Every version of an edited message, for the group's teachers. */
export function HistorySheet({ m, accent, onClose }: { m: ChatMessage | null; accent: Accent; onClose: () => void }) {
  const [list, setList] = useState<{ text: string | null; at: string; current?: boolean }[] | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!m) return;
    let alive = true;
    chatApi
      .history(m.id)
      .then((r) => alive && setList(r))
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, [m]);
  if (!m) return <Sheet open={false} onClose={onClose}>{null}</Sheet>;
  return (
    <Sheet open onClose={onClose} tall={(list?.length ?? 0) > 3}>
      <View style={{ paddingHorizontal: S.lg, gap: 2, marginBottom: S.md }}>
        <Text style={T.title}>{tr('Tahrir tarixi')}</Text>
        <Text style={T.small}>{m.sender_name}</Text>
      </View>
      {!list ? (
        error ? (
          <Text style={[T.small, { textAlign: 'center', padding: S.xl }]}>{tr('Yuklab bo‘lmadi')}</Text>
        ) : (
          <ActivityIndicator color={accent.tint} style={{ margin: S.xl }} />
        )
      ) : (
        <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: S.lg, gap: S.sm, paddingBottom: S.sm }}>
          {list.map((v, i) => (
            <View key={i} style={[styles.version, v.current && { backgroundColor: accent.soft }]}>
              <Text style={[styles.versionLabel, v.current && { color: accent.deep }]}>
                {v.current ? tr('Hozirgi') : i === 0 ? tr('Asl matn') : tr('{n}-variant', { n: i + 1 })} · {when(v.at)}
              </Text>
              <Text style={T.body}>{v.text || '—'}</Text>
            </View>
          ))}
        </ScrollView>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  scrim: { backgroundColor: 'rgba(8,12,32,0.42)' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: '88%',
    backgroundColor: '#fff',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: S.sm,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: 'rgba(14,21,48,0.16)', marginBottom: S.md },
  chips: { gap: S.sm, paddingHorizontal: S.lg, paddingBottom: S.md },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 34, paddingHorizontal: 13, borderRadius: 17 },
  chipText: { fontSize: 14, fontWeight: '700', color: C.ink2, fontVariant: ['tabular-nums'] },
  row: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingHorizontal: S.lg, paddingVertical: 8 },
  sub: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  emoji: { fontSize: 24 },
  version: { padding: S.md, borderRadius: 14, backgroundColor: C.bg, gap: 4 },
  versionLabel: { fontSize: 12, fontWeight: '700', color: C.ink3 },
});
