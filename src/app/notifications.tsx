import { router } from 'expo-router';
import { Image } from 'expo-image';
import { useState } from 'react';
import { FlatList, Platform, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, fileUrl, type Notice } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { ago } from '@/lib/format';
import { useLoad } from '@/lib/use-load';
import { TopBar } from '@/features/shared/TopBar';
import { Backdrop, Glass } from '@/ui/Glass';
import { Button, Empty, ErrorBox, haptic, IconTile, Loading } from '@/ui/kit';
import { C, S, T } from '@/ui/theme';
import { t } from '@/lib/i18n';
import { noticeHref, openNotice } from '@/lib/notify';

export default function Notifications() {
  const insets = useSafeAreaInsets();
  const { user, role, accent } = useAuth();
  const q = useLoad(() => (user && role ? api.notices(user.id, role) : Promise.resolve([] as Notice[])), [user?.id, role]);
  const [open, setOpen] = useState<number | null>(null);
  const list = q.data ?? [];
  const unread = list.filter((n) => !n.is_read).length;

  const read = (n: Notice) => {
    // An exam's notice keeps its own button; the others go straight to what they are about.
    const there = /^\/exams/.test(n.link ?? '') ? null : noticeHref(n.link, role);
    if (!there) setOpen((cur) => (cur === n.id ? null : n.id));
    if (!n.is_read) {
      haptic.tap();
      q.setData(list.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)));
      api.readNotice(n.id).catch(() => {});
    }
    if (!there) return;
    if (/^\/(student|parent)\//.test(there)) openNotice(there);
    else router.replace(there as never);
  };

  const readAll = () => {
    if (!user || !role) return;
    q.setData(list.map((x) => ({ ...x, is_read: true })));
    api.readAllNotices(user.id, role).catch(() => q.reload());
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Backdrop accent={accent.tint} glow={accent.glow} />
      <FlatList
        data={q.loading || (q.error && !q.data) ? [] : list}
        keyExtractor={(n) => String(n.id)}
        contentContainerStyle={{ padding: S.lg, paddingTop: Platform.OS === 'ios' ? S.lg : insets.top + S.md, gap: S.md, paddingBottom: insets.bottom + S.xxl }}
        refreshControl={<RefreshControl refreshing={q.refreshing} onRefresh={q.refresh} tintColor={accent.tint} colors={[accent.tint]} />}
        ListHeaderComponent={
          <View style={{ gap: S.md }}>
            <TopBar
              title={t('Bildirishnomalar')}
              subtitle={unread ? t('{n} ta o‘qilmagan', { n: unread }) : undefined}
              close
              right={unread ? <Button label={t('Hammasi o‘qildi')} kind="quiet" onPress={readAll} /> : undefined}
            />
            {q.loading ? <Loading /> : null}
            {q.error && !q.data ? <ErrorBox message={q.error} onRetry={q.reload} /> : null}
          </View>
        }
        ListEmptyComponent={
          q.loading || q.error ? undefined : <Empty icon="bell" title={t('Bildirishnoma yo‘q')} text={t('Markazdan xabar kelsa, shu yerda ko‘rasiz.')} />
        }
        renderItem={({ item: n }) => {
          const img = fileUrl(n.image, 'notifications');
          const expanded = open === n.id;
          return (
            <Pressable onPress={() => read(n)} accessibilityRole="button" accessibilityState={{ expanded }}>
              <Glass strong={!n.is_read} style={styles.item}>
                <IconTile icon="bell" color={n.is_read ? C.ink3 : accent.deep} bg={n.is_read ? C.noneSoft : accent.soft} size={38} />
                <View style={{ flex: 1, gap: 3 }}>
                  <View style={styles.titleRow}>
                    <Text style={[T.head, { flex: 1 }]} numberOfLines={expanded ? undefined : 1}>
                      {n.title}
                    </Text>
                    {!n.is_read ? <View style={[styles.dot, { backgroundColor: accent.tint }]} /> : null}
                  </View>
                  <Text style={T.sub} numberOfLines={expanded ? undefined : 2}>
                    {n.description}
                  </Text>
                  {expanded && img ? <Image source={{ uri: img }} style={styles.img} contentFit="cover" /> : null}
                  {/^\/exams\/\d+$/.test(n.link ?? '') ? (
                    <Button label={t('Natijani ko‘rish')} kind="glass" icon="quiz" onPress={() => router.push(n.link as `/exams/${string}`)} style={{ alignSelf: 'flex-start', marginTop: 4 }} />
                  ) : null}
                  <Text style={T.tiny}>{ago(n.createdAt)}</Text>
                </View>
              </Glass>
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  item: { flexDirection: 'row', gap: S.md, padding: S.lg },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: S.sm },
  dot: { width: 9, height: 9, borderRadius: 5 },
  img: { width: '100%', aspectRatio: 16 / 9, borderRadius: 14, marginTop: 6 },
});
