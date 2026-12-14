import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { fileUrl } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { roomPhoto, useInbox, type ChatMessage, type InboxItem } from '@/lib/chat';
import { Glass } from '@/ui/Glass';
import { Icon } from '@/ui/Icon';
import { Empty, ErrorBox, haptic, Loading, Screen, Tap } from '@/ui/kit';
import { C, S, T } from '@/ui/theme';
import { GroupAvatar, PersonAvatar } from './look';
import { t } from '@/lib/i18n';

export function chatTime(iso: string | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  const y = new Date(now);
  y.setDate(now.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return 'Kecha';
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function preview(m: ChatMessage | null | undefined, meId: string, meType: string, direct = false): string {
  if (!m) return direct ? t('Savolingiz bo‘lsa, shu yerga yozing') : t('Hali xabar yo‘q. Birinchi bo‘lib yozing!');
  const mine = String(m.sender_id) === meId && m.sender_type === meType;
  const who = mine ? t('Siz') : direct ? '' : (m.sender_name || '').split(' ')[0];
  const body = m.message_type === 'image' ? `${t('Rasm')}${m.text ? ` · ${m.text}` : ''}` : m.message_type === 'file' ? t('Fayl · {n}', { n: m.file_name ?? '' }) : m.text ?? '';
  return who ? `${who}: ${body}` : body;
}

const PEER_ROLE: Record<string, string> = {
  support_teacher: 'Yordamchi ustoz',
  main_teacher: 'Ustoz',
  student: 'O‘quvchi',
};

/** The user's group chats first, then their private chats (a student always sees their support teacher). */
export function ChatList() {
  const { id, role, accent } = useMe();
  const inbox = useInbox();
  const { reload } = inbox;

  // Coming back from a room: its badge is gone.
  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  const open = (r: InboxItem) => {
    haptic.tap();
    router.push({
      pathname: '/chat/[id]',
      params: {
        id: String(r.id),
        name: r.title,
        groupId: String(r.group_id),
        kind: r.kind,
        ...(r.peer ? { peerId: String(r.peer.id), peerType: r.peer.type, peerRole: r.peer.role } : {}),
      },
    });
  };

  const groups = inbox.data?.groups ?? [];
  const directs = inbox.data?.directs ?? [];

  const row = (r: InboxItem, i: number, count: number) => {
    const direct = r.kind === 'direct';
    const last = r.last_message;
    const sub = direct ? [r.peer ? t(PEER_ROLE[r.peer.role] ?? '') : null, r.group_name].filter(Boolean).join(' · ') : null;
    return (
      <Tap
        key={`${r.kind}-${r.id}`}
        onPress={() => open(r)}
        scaleTo={0.985}
        accessibilityRole="button"
        accessibilityLabel={`${r.title}${r.unread ? `, ${r.unread} ta yangi xabar` : ''}`}>
        <View style={styles.row}>
          {direct ? (
            <View>
              <PersonAvatar
                name={r.title}
                uri={r.peer?.photo ? fileUrl(r.peer.photo, r.peer.type === 'teacher' ? 'teachers' : 'students') : undefined}
                size={54}
              />
              {r.peer?.role === 'support_teacher' ? (
                <View style={[styles.roleBadge, { backgroundColor: accent.tint }]}>
                  <Icon name="support" size={12} color="#fff" />
                </View>
              ) : null}
            </View>
          ) : (
            <GroupAvatar id={r.group_id} name={r.title} size={54} uri={roomPhoto(r)} />
          )}
          <View style={[styles.body, i < count - 1 && styles.line]}>
            <View style={styles.top}>
              <Text style={[T.head, { flex: 1 }]} numberOfLines={1}>
                {r.title}
              </Text>
              <Text style={[styles.time, r.unread > 0 && { color: accent.tint, fontWeight: '700' }]}>{chatTime(last?.created_at)}</Text>
            </View>
            {sub ? (
              <Text style={[styles.sub, { color: accent.tint }]} numberOfLines={1}>
                {sub}
              </Text>
            ) : null}
            <View style={styles.top}>
              <Text style={[T.small, { flex: 1, color: last ? C.ink2 : C.ink3, fontWeight: '400' }]} numberOfLines={direct ? 1 : 2}>
                {preview(last, String(id), role, direct)}
              </Text>
              {r.unread > 0 ? (
                <View style={[styles.badge, { backgroundColor: accent.tint }]}>
                  <Text style={styles.badgeText}>{r.unread > 99 ? '99+' : r.unread}</Text>
                </View>
              ) : null}
            </View>
          </View>
        </View>
      </Tap>
    );
  };

  return (
    <Screen back title={t('Chatlar')} subtitle={role === 'teacher' ? t('Guruhlar va o‘quvchilar') : t('Guruh va ustozingiz')} refreshing={inbox.refreshing} onRefresh={inbox.refresh}>
      {inbox.loading ? (
        <Loading />
      ) : inbox.error && !inbox.data ? (
        <ErrorBox message={inbox.error} onRetry={inbox.reload} />
      ) : groups.length || directs.length ? (
        <>
          {groups.length ? (
            // The first card overlaps the coloured header, like every other screen: no label above it.
            <Glass strong radius={26} style={{ paddingVertical: S.xs }}>
              {groups.map((r, i) => row(r, i, groups.length))}
            </Glass>
          ) : null}
          <View style={{ gap: S.sm }}>
            <Text style={styles.section}>{t('Shaxsiy')}</Text>
            {directs.length ? (
              <Glass strong radius={26} style={{ paddingVertical: S.xs }}>
                {directs.map((r, i) => row(r, i, directs.length))}
              </Glass>
            ) : (
              <Glass strong radius={22} style={styles.hint}>
                <Icon name="message" size={18} color={accent.tint} />
                <Text style={[T.small, { flex: 1 }]}>
                  {role === 'teacher'
                    ? t('O‘quvchilar sizga yozsa, shu yerda ko‘rinadi. Guruh chatida a’zolar ro‘yxatidan ham yozishingiz mumkin.')
                    : 'Guruhingizda ustoz topilmadi.'}
                </Text>
              </Glass>
            )}
          </View>
        </>
      ) : (
        <Empty icon="chat" title={t('Chat yo‘q')} text={t('Guruhga qo‘shilganingizdan keyin guruh chati shu yerda paydo bo‘ladi.')} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { fontSize: 13, fontWeight: '700', color: C.ink3, textTransform: 'uppercase', letterSpacing: 0.6, marginLeft: S.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingLeft: S.lg },
  body: { flex: 1, gap: 2, paddingVertical: S.md, paddingRight: S.lg },
  line: { borderBottomWidth: StyleSheet.hairlineWidth * 2, borderBottomColor: C.line },
  top: { flexDirection: 'row', alignItems: 'center', gap: S.sm },
  sub: { fontSize: 12, fontWeight: '600' },
  time: { fontSize: 12, color: C.ink3, fontVariant: ['tabular-nums'] },
  badge: { minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: '#fff', fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] },
  roleBadge: { position: 'absolute', right: -2, bottom: -2, width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#fff' },
  hint: { flexDirection: 'row', alignItems: 'center', gap: S.md, padding: S.lg },
});
