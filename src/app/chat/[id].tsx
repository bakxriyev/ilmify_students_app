import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import type React from 'react';
import { useCallback, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import Animated, { FadeIn, FadeInDown, FadeOut, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMe } from '@/lib/auth';
import { chatApi, lastSeenLabel, roomPhoto, sameUser, useRoom, type ChatMember, type ChatMessage } from '@/lib/chat';
import { dayKey, dayLabel, fullName, relativeDay, todayKey } from '@/lib/format';
import { Bubble, type MsgItem } from '@/features/chat/Bubble';
import { GroupAvatar, PersonAvatar, Wallpaper } from '@/features/chat/look';
import { MessageMenu, type MenuTarget } from '@/features/chat/MessageMenu';
import { HistorySheet, PeopleSheet } from '@/features/chat/Sheets';
import { photoOf, quoteText, ROLE_LABEL } from '@/features/chat/util';
import { Glass } from '@/ui/Glass';
import { Icon } from '@/ui/Icon';
import { ErrorBox, haptic } from '@/ui/kit';
import { C, R, S, T } from '@/ui/theme';
import { t } from '@/lib/i18n';

type Item = MsgItem | { kind: 'day'; key: string };

export default function ChatRoomScreen() {
  const params = useLocalSearchParams<{
    id: string;
    name?: string;
    groupId?: string;
    kind?: 'group' | 'direct';
    peerId?: string;
    peerType?: string;
    peerRole?: string;
  }>();
  const roomId = Number(params.id);
  const insets = useSafeAreaInsets();
  const { user, role, accent } = useMe();
  const me = useMemo(() => ({ id: String(user.id), type: role, name: fullName(user) }), [user, role]);
  const room = useRoom(roomId, me);
  // A notification knows only the room; what kind it is and who is on the other side comes from the server.
  const direct = (params.kind ?? room.info?.kind) === 'direct';
  const peer: ChatMember | undefined = direct ? room.members.find((x) => !sameUser(x.userId, x.userType, me.id, me.type)) : undefined;
  const groupId = params.groupId ?? (room.info ? String(room.info.group_id) : undefined);
  const title = (direct ? params.name ?? peer?.userName : room.info?.title || params.name) ?? (direct ? t('Shaxsiy chat') : t('Guruh'));
  const staff = !!room.info?.can_manage;

  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [editing, setEditing] = useState<ChatMessage | null>(null);
  const [menu, setMenu] = useState<MenuTarget | null>(null);
  const [people, setPeople] = useState<{ id: string; filter: string | null } | null>(null);
  const [historyOf, setHistoryOf] = useState<ChatMessage | null>(null);
  const [viewer, setViewer] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const listRef = useRef<FlatList<Item>>(null);
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const say = useCallback((t: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), text: t });
    toastTimer.current = setTimeout(() => setToast(null), 1800);
  }, []);

  // Newest first for the inverted list; a day chip sits above each day's oldest message.
  const items = useMemo<Item[]>(() => {
    const list = room.messages;
    const out: Item[] = [];
    for (let i = list.length - 1; i >= 0; i--) {
      const m = list[i];
      const prev = list[i - 1];
      const next = list[i + 1];
      const mine = sameUser(m.sender_id, m.sender_type, me.id, me.type);
      const k = dayKey(m.created_at);
      const same = (a?: ChatMessage) => !!a && sameUser(a.sender_id, a.sender_type, m.sender_id, m.sender_type) && dayKey(a.created_at) === k;
      out.push({ kind: 'msg', m, mine, head: !same(prev), tail: !same(next) });
      if (!prev || dayKey(prev.created_at) !== k) out.push({ kind: 'day', key: k });
    }
    return out;
  }, [room.messages, me.id, me.type]);

  const students = room.members.filter((x) => x.userType === 'student').length;
  const peopleMsg = people ? room.messages.find((x) => String(x.id) === people.id) ?? null : null;

  const onChange = (v: string) => {
    setText(v);
    if (editing) return;
    room.setTypingState(v.length > 0);
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => room.setTypingState(false), 2500);
  };

  const focusInput = () => setTimeout(() => inputRef.current?.focus(), 120);

  const send = () => {
    if (!text.trim()) return;
    haptic.light();
    if (editing) {
      const target = editing;
      setEditing(null);
      setText('');
      room.edit(target, text).catch(() => say(t('O‘zgartirib bo‘lmadi')));
      return;
    }
    room.sendText(text, replyTo);
    setText('');
    setReplyTo(null);
    room.setTypingState(false);
  };

  const pickImage = async () => {
    haptic.tap();
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (res.canceled || !res.assets?.[0]) return;
    const a = res.assets[0];
    room.sendImage({ uri: a.uri, fileName: a.fileName, mimeType: a.mimeType, file: (a as { file?: File }).file ?? null }, text, replyTo);
    setText('');
    setReplyTo(null);
  };

  const startReply = (m: ChatMessage) => {
    setMenu(null);
    if (editing) {
      setEditing(null);
      setText('');
    }
    setReplyTo(m);
    focusInput();
  };

  const startEdit = (m: ChatMessage) => {
    setMenu(null);
    setReplyTo(null);
    setEditing(m);
    setText(m.text ?? '');
    focusInput();
  };

  const cancelCompose = () => {
    if (editing) setText('');
    setEditing(null);
    setReplyTo(null);
  };

  const jumpTo = useCallback(
    (id: number | string) => {
      const index = items.findIndex((it) => it.kind === 'msg' && String(it.m.id) === String(id));
      if (index < 0) {
        say(t('Bu xabar ancha oldin yozilgan: yuqoriga aylantiring'));
        return;
      }
      listRef.current?.scrollToIndex({ index, viewPosition: 0.5, animated: true });
      setFlash(String(id));
      setTimeout(() => setFlash(null), 1400);
    },
    [items, say],
  );

  /** A private chat with someone from this room. */
  const openDirect = useCallback(async (peerId: number | string, peerType: string, peerName: string) => {
    try {
      const r = await chatApi.direct(peerId);
      setMenu(null);
      router.push({
        pathname: '/chat/[id]',
        params: { id: String(r.id), name: peerName, groupId: String(r.group_id), kind: 'direct', peerId: String(peerId), peerType },
      });
    } catch {
      haptic.warn();
    }
  }, []);
  // Teachers write to students, students to teachers.
  const canDirect = (type: string) => !direct && type !== role && (type === 'student' || type === 'teacher') && role !== 'parent';

  const openInfo = () => {
    if (direct) return;
    haptic.tap();
    router.push({ pathname: '/chat/info/[id]', params: { id: String(roomId), name: title, groupId: groupId ?? '' } });
  };

  const subtitle = room.typing.length
    ? t('{n} yozmoqda…', { n: room.typing.slice(0, 2).join(', ') })
    : !room.live && room.loading
      ? t('ulanmoqda…')
      : direct
        ? peer
          ? lastSeenLabel(peer)
          : t(ROLE_LABEL[params.peerRole ?? ''] ?? '')
        : [students ? t('{n} o‘quvchi', { n: students }) : null, room.online ? t('{n} onlayn', { n: room.online }) : null].filter(Boolean).join(' · ');
  const subtitleLive = room.typing.length > 0 || (direct && peer?.isOnline);
  const pinned = room.info?.pinned ?? null;
  const groupUri = roomPhoto(room.info);
  const composing = editing ?? replyTo;

  return (
    <View style={{ flex: 1, backgroundColor: '#DCE5FF' }}>
      <Wallpaper role={role} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        {/* header */}
        <Glass strong radius={0} style={[styles.header, { paddingTop: insets.top + S.xs }]}>
          <View style={styles.headerRow}>
            <Pressable
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
              hitSlop={10}
              style={styles.back}
              accessibilityRole="button"
              accessibilityLabel={t('Orqaga')}>
              <Icon name="chevronLeft" size={20} color={accent.deep} />
            </Pressable>
            <Pressable
              onPress={openInfo}
              disabled={direct}
              style={({ pressed }) => [styles.headerBody, pressed && { opacity: 0.6 }]}
              accessibilityRole={direct ? undefined : 'button'}
              accessibilityLabel={direct ? title : t('{n}. Guruh ma’lumoti va a’zolar', { n: title })}>
              {direct ? (
                <View>
                  <PersonAvatar name={title} uri={photoOf(params.peerType ?? peer?.userType ?? 'teacher', peer?.userPhoto)} size={40} />
                  {peer?.isOnline ? <View style={styles.dot} /> : null}
                </View>
              ) : (
                <GroupAvatar id={groupId ?? roomId} name={title} size={40} uri={groupUri} />
              )}
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={T.head} numberOfLines={1}>
                  {title}
                </Text>
                <Text style={[styles.sub, subtitleLive ? { color: accent.tint } : null]} numberOfLines={1}>
                  {subtitle || ' '}
                </Text>
              </View>
            </Pressable>
          </View>

          {pinned ? (
            <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut.duration(120)} style={styles.pinned}>
              <Pressable
                onPress={() => jumpTo(pinned.id)}
                style={styles.pinnedBody}
                accessibilityRole="button"
                accessibilityLabel={t('Mahkamlangan xabar: {q}', { q: quoteText(pinned) })}>
                <View style={[styles.pinnedBar, { backgroundColor: accent.tint }]} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[styles.pinnedTitle, { color: accent.tint }]}>{t('Mahkamlangan xabar')}</Text>
                  <Text style={styles.pinnedText} numberOfLines={1}>
                    {pinned.sender_name ? `${pinned.sender_name.split(' ')[0]}: ` : ''}
                    {quoteText(pinned)}
                  </Text>
                </View>
              </Pressable>
              {room.info?.can_pin ? (
                <Pressable
                  onPress={() => {
                    haptic.tap();
                    room.pin(null).catch(() => say(t('Bo‘lmadi')));
                  }}
                  hitSlop={8}
                  style={styles.pinnedClose}
                  accessibilityRole="button"
                  accessibilityLabel={t('Mahkamlashni olish')}>
                  <Icon name="close" size={16} color={C.ink3} />
                </Pressable>
              ) : (
                <Icon name="pushpin" size={16} color={C.ink3} style={{ marginRight: S.sm }} />
              )}
            </Animated.View>
          ) : null}
        </Glass>

        {room.loading ? (
          <View style={styles.center}>
            <ActivityIndicator color={accent.deep} />
          </View>
        ) : room.error && !room.messages.length ? (
          <View style={{ padding: S.lg }}>
            <ErrorBox message={room.error} onRetry={() => router.replace({ pathname: '/chat/[id]', params })} />
          </View>
        ) : (
          <FlatList
            ref={listRef}
            inverted
            data={items}
            keyExtractor={(it) => (it.kind === 'day' ? `d-${it.key}` : `m-${it.m.id}`)}
            renderItem={({ item }) =>
              item.kind === 'day' ? (
                <DayChip k={item.key} />
              ) : (
                <Bubble
                  item={item}
                  accent={accent}
                  me={me}
                  direct={direct}
                  flash={flash === String(item.m.id)}
                  onImage={setViewer}
                  onRetry={room.retry}
                  onMenu={(_, rect) => setMenu({ item, rect })}
                  onReply={startReply}
                  onReact={room.react}
                  onReactors={(m, emoji) => setPeople({ id: String(m.id), filter: emoji })}
                  onQuote={jumpTo}
                />
              )
            }
            onScrollToIndexFailed={(e) => {
              listRef.current?.scrollToOffset({ offset: e.averageItemLength * e.index, animated: true });
              setTimeout(() => listRef.current?.scrollToIndex({ index: e.index, viewPosition: 0.5 }), 250);
            }}
            contentContainerStyle={{ paddingHorizontal: S.md, paddingVertical: S.md }}
            onEndReached={room.loadOlder}
            onEndReachedThreshold={0.3}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
            ListFooterComponent={room.loadingOlder ? <ActivityIndicator color={accent.deep} style={{ marginVertical: S.md }} /> : undefined}
            ListEmptyComponent={
              <View style={[styles.emptyWrap, { transform: [{ scaleY: -1 }] }]}>
                <View style={styles.empty}>
                  {direct ? <PersonAvatar name={title} size={64} /> : <GroupAvatar id={groupId ?? roomId} name={title} size={64} uri={groupUri} />}
                  <Text style={T.head}>{t('Hali xabar yo‘q')}</Text>
                  <Text style={[T.small, { textAlign: 'center' }]}>
                    {direct
                      ? role === 'student'
                        ? t('Savolingizni yozing: ustoz shu yerda javob beradi.')
                        : t('O‘quvchiga birinchi xabarni yozing.')
                      : t('Guruhga birinchi xabarni yozing: salom bering yoki savol bering.')}
                  </Text>
                </View>
              </View>
            }
          />
        )}

        {toast ? (
          <Animated.View key={toast.id} entering={FadeInDown.duration(180)} exiting={FadeOutDown.duration(160)} style={styles.toastWrap} pointerEvents="none">
            <View style={styles.toast}>
              <Text style={styles.toastText}>{toast.text}</Text>
            </View>
          </Animated.View>
        ) : null}

        {/* composer */}
        <View style={[styles.composerWrap, { paddingBottom: Math.max(insets.bottom, S.sm) }]}>
          {composing ? (
            <Animated.View key={editing ? 'edit' : 'reply'} entering={FadeInDown.duration(180)} exiting={FadeOut.duration(120)} style={styles.replyBar}>
              <Icon name={editing ? 'edit' : 'reply'} size={18} color={accent.tint} />
              <View style={[styles.replyLine, { backgroundColor: accent.tint }]} />
              <Pressable onPress={() => jumpTo(composing.id)} style={{ flex: 1, minWidth: 0 }} accessibilityRole="button">
                <Text style={[styles.replyName, { color: accent.tint }]} numberOfLines={1}>
                  {editing
                    ? t('Tahrirlash')
                    : sameUser(composing.sender_id, composing.sender_type, me.id, me.type)
                      ? t('O‘zingizga javob')
                      : t('{n}ga javob', { n: composing.sender_name })}
                </Text>
                <Text style={styles.replyText} numberOfLines={1}>
                  {quoteText(composing)}
                </Text>
              </Pressable>
              <Pressable onPress={cancelCompose} hitSlop={10} accessibilityRole="button" accessibilityLabel={editing ? t('Tahrirni bekor qilish') : t('Javobni bekor qilish')} style={styles.replyClose}>
                <Icon name="close" size={16} color={C.ink3} />
              </Pressable>
            </Animated.View>
          ) : null}
          <View style={styles.composer}>
            {editing ? (
              <View style={styles.attach} />
            ) : (
              <Pressable onPress={pickImage} style={styles.attach} hitSlop={6} accessibilityRole="button" accessibilityLabel={t('Rasm yuborish')}>
                <Icon name="attach" size={22} color={C.ink3} />
              </Pressable>
            )}
            <View style={styles.inputBox}>
              <TextInput
                ref={inputRef}
                value={text}
                onChangeText={onChange}
                placeholder={editing ? t('Yangi matn…') : t('Xabar yozing…')}
                placeholderTextColor={C.ink3}
                style={styles.input}
                multiline
                maxLength={4000}
                selectionColor={accent.tint}
                accessibilityLabel={t('Xabar')}
                onKeyPress={(e) => {
                  // Web: Enter sends, Shift+Enter breaks the line, Escape drops the reply or edit.
                  const ne = e.nativeEvent as { key: string; shiftKey?: boolean };
                  if (Platform.OS !== 'web') return;
                  if (ne.key === 'Enter' && !ne.shiftKey) {
                    (e as unknown as { preventDefault?: () => void }).preventDefault?.();
                    send();
                  } else if (ne.key === 'Escape') cancelCompose();
                }}
              />
            </View>
            <Pressable
              onPress={send}
              disabled={!text.trim()}
              style={({ pressed }) => [styles.send, { backgroundColor: text.trim() ? accent.tint : 'rgba(14,21,48,0.08)' }, pressed && { transform: [{ scale: 0.92 }] }]}
              accessibilityRole="button"
              accessibilityLabel={editing ? t('Saqlash') : t('Yuborish')}>
              <Icon name={editing ? 'check' : 'send'} size={18} color={text.trim() ? '#fff' : C.ink3} weight="bold" />
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>

      {menu ? (
        <MessageMenu
          key={String(menu.item.m.id)}
          target={menu}
          me={me}
          accent={accent}
          direct={direct}
          staff={staff}
          canPin={!!room.info?.can_pin}
          pinnedId={pinned ? String(pinned.id) : null}
          canDirect={canDirect(menu.item.m.sender_type)}
          onClose={() => setMenu(null)}
          onReact={(m, e) => {
            room.react(m, e);
            setMenu(null);
          }}
          onReply={startReply}
          onCopied={() => {
            setMenu(null);
            say(t('Nusxa olindi'));
          }}
          onEdit={startEdit}
          onPin={(m) => {
            setMenu(null);
            room
              .pin(m)
              .then(() => say(m ? t('Xabar mahkamlandi') : t('Mahkamlash olindi')))
              .catch(() => say(t('Bo‘lmadi')));
          }}
          onDelete={(m) => {
            setMenu(null);
            if (replyTo && String(replyTo.id) === String(m.id)) setReplyTo(null);
            room
              .remove(m)
              .then(() => say(t('Xabar o‘chirildi')))
              .catch(() => say(t('O‘chirib bo‘lmadi')));
          }}
          onPeople={(m) => {
            setMenu(null);
            setPeople({ id: String(m.id), filter: null });
          }}
          onHistory={(m) => {
            setMenu(null);
            setHistoryOf(m);
          }}
          onDirect={(m) => openDirect(m.sender_id, m.sender_type, m.sender_name)}
        />
      ) : null}

      <PeopleSheet
        key={people ? `p-${people.id}-${people.filter}` : 'p-none'}
        m={peopleMsg}
        me={me}
        accent={accent}
        canSeeReads={!!peopleMsg && (staff || sameUser(peopleMsg.sender_id, peopleMsg.sender_type, me.id, me.type))}
        filter={people?.filter}
        onClose={() => setPeople(null)}
      />
      <HistorySheet key={historyOf ? `h-${historyOf.id}` : 'h-none'} m={historyOf} accent={accent} onClose={() => setHistoryOf(null)} />

      <Modal visible={!!viewer} transparent animationType="fade" onRequestClose={() => setViewer(null)}>
        <Pressable style={styles.viewer} onPress={() => setViewer(null)} accessibilityLabel={t('Yopish')}>
          {viewer ? <Image source={{ uri: viewer }} style={{ width: '100%', height: '80%' }} contentFit="contain" /> : null}
        </Pressable>
      </Modal>
    </View>
  );
}

function DayChip({ k }: { k: string }) {
  const rel = k === todayKey() ? t('Bugun') : relativeDay(k);
  const label = rel === t('Bugun') || rel === t('Kecha') ? rel : dayLabel(k);
  return (
    <View style={styles.dayWrap}>
      <View style={styles.day}>
        <Text style={styles.dayText}>{label}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: S.md,
    paddingBottom: S.sm,
    borderWidth: 0,
    borderBottomWidth: StyleSheet.hairlineWidth * 2,
    borderBottomColor: C.line,
    zIndex: 2,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: S.sm },
  headerBody: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: S.md, paddingRight: S.sm },
  back: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', right: 0, bottom: 0, width: 12, height: 12, borderRadius: 6, backgroundColor: '#22C55E', borderWidth: 2, borderColor: '#fff' },
  sub: { fontSize: 13, color: C.ink3 },
  pinned: { flexDirection: 'row', alignItems: 'center', marginTop: S.sm, marginHorizontal: -S.md, marginBottom: -S.sm, paddingVertical: 6, paddingLeft: S.md, borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: C.line },
  pinnedBody: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: S.sm },
  pinnedBar: { width: 3, height: 34, borderRadius: 2 },
  pinnedTitle: { fontSize: 13, fontWeight: '700' },
  pinnedText: { fontSize: 14, color: C.ink2 },
  pinnedClose: { width: 40, height: 36, alignItems: 'center', justifyContent: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyWrap: { alignItems: 'center', padding: S.xl, marginTop: S.x3 },
  empty: { alignItems: 'center', gap: S.sm, padding: S.xl, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.78)', maxWidth: 320 },
  dayWrap: { alignItems: 'center', marginVertical: S.md },
  day: { paddingHorizontal: S.md, paddingVertical: 5, borderRadius: R.pill, backgroundColor: 'rgba(20,30,70,0.32)' },
  dayText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  toastWrap: { position: 'absolute', left: 0, right: 0, bottom: 96, alignItems: 'center', zIndex: 5 },
  toast: { paddingHorizontal: S.lg, paddingVertical: 10, borderRadius: R.pill, backgroundColor: 'rgba(14,21,48,0.86)' },
  toastText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  composerWrap: {
    paddingHorizontal: S.sm,
    paddingTop: S.sm,
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderTopWidth: StyleSheet.hairlineWidth * 2,
    borderTopColor: C.line,
    gap: S.sm,
  },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: S.sm },
  replyBar: { flexDirection: 'row', alignItems: 'center', gap: S.sm, paddingHorizontal: S.sm },
  replyLine: { width: 3, height: 34, borderRadius: 2 },
  replyName: { fontSize: 14, fontWeight: '700' },
  replyText: { fontSize: 14, color: C.ink2 },
  replyClose: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
  attach: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
  inputBox: { flex: 1, minHeight: 44, maxHeight: 130, borderRadius: 22, backgroundColor: C.bg, justifyContent: 'center' },
  input: { fontSize: 16, lineHeight: 21, color: C.ink, paddingHorizontal: S.lg, paddingTop: 11, paddingBottom: 11, outlineStyle: 'none' } as object,
  send: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  viewer: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', alignItems: 'center', justifyContent: 'center' },
});
