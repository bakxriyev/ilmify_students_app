import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMe } from '@/lib/auth';
import { chatApi, chatFileUrl, lastSeenLabel, roomPhoto, sameUser, type ChatMember, type ChatMessage, type RoomInfo } from '@/lib/chat';
import { GroupAvatar, PersonAvatar } from '@/features/chat/look';
import { photoOf, ROLE_LABEL, when } from '@/features/chat/util';
import { Glass } from '@/ui/Glass';
import { Icon, type IconName } from '@/ui/Icon';
import { ErrorBox, haptic, Segmented } from '@/ui/kit';
import { C, S, T } from '@/ui/theme';
import { t as tr } from '@/lib/i18n';

type Tab = 'members' | 'media' | 'files';
const RANK: Record<string, number> = { main_teacher: 0, support_teacher: 1, student: 2, parent: 3 };

/** Telegram's group profile: the photo, who is in the group and when they were last online, shared photos and files. */
export default function GroupInfoScreen() {
  const params = useLocalSearchParams<{ id: string; name?: string; groupId?: string }>();
  const roomId = Number(params.id);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { user, role, accent } = useMe();
  const me = { id: String(user.id), type: role };
  const [info, setInfo] = useState<RoomInfo | null>(null);
  const [members, setMembers] = useState<ChatMember[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('members');
  const [media, setMedia] = useState<Record<'image' | 'file', ChatMessage[] | null>>({ image: null, file: null });
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [viewer, setViewer] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const load = useCallback(() => {
    chatApi
      .info(roomId)
      .then((r) => {
        setInfo(r);
        setError(null);
      })
      .catch((e: Error) => setError(e.message || tr('Yuklab bo‘lmadi')));
    chatApi
      .members(roomId)
      .then(setMembers)
      .catch(() => {});
  }, [roomId]);

  const loadMedia = useCallback(
    (type: 'image' | 'file') => {
      chatApi
        .media(roomId, type)
        .then((list) => setMedia((cur) => ({ ...cur, [type]: list })))
        .catch(() => setMedia((cur) => ({ ...cur, [type]: [] })));
    },
    [roomId],
  );

  // Fresh on every visit, and online dots kept current while open.
  useFocusEffect(
    useCallback(() => {
      load();
      const t = setInterval(() => {
        chatApi
          .members(roomId)
          .then(setMembers)
          .catch(() => {});
      }, 30000);
      return () => clearInterval(t);
    }, [load, roomId]),
  );

  const changeTab = (k: Tab) => {
    setTab(k);
    if (k === 'media' && !media.image) loadMedia('image');
    if (k === 'files' && !media.file) loadMedia('file');
  };

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const seen = (m: ChatMember) => (m.isOnline ? Number.MAX_SAFE_INTEGER : m.lastSeen ? new Date(m.lastSeen).getTime() : 0);
    return (members ?? [])
      .filter((m) => !needle || m.userName.toLowerCase().includes(needle))
      .sort((a, b) => (RANK[a.role ?? 'student'] ?? 2) - (RANK[b.role ?? 'student'] ?? 2) || seen(b) - seen(a) || a.userName.localeCompare(b.userName));
  }, [members, q]);

  const online = (members ?? []).filter((m) => m.isOnline || sameUser(m.userId, m.userType, me.id, me.type)).length;
  const title = info?.title || params.name || tr('Guruh');
  const uri = roomPhoto(info);
  const canDirect = (type: string) => type !== role && (type === 'student' || type === 'teacher') && role !== 'parent';

  const flashNote = (t: string) => {
    setNote(t);
    setTimeout(() => setNote(null), 1800);
  };

  const pickPhoto = async () => {
    haptic.tap();
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.85 });
    if (res.canceled || !res.assets?.[0]) return;
    const a = res.assets[0];
    setBusy(true);
    try {
      const form = new FormData();
      const name = a.fileName || `guruh-${Date.now()}.jpg`;
      if (Platform.OS === 'web') {
        const blob = (a as { file?: File }).file ?? (await (await fetch(a.uri)).blob());
        form.append('file', blob, name);
      } else {
        form.append('file', { uri: a.uri, name, type: a.mimeType || 'image/jpeg' } as unknown as Blob);
      }
      const r = await chatApi.setPhoto(roomId, form);
      setInfo((cur) => (cur ? { ...cur, ...r } : cur));
      haptic.success();
      flashNote(tr('Guruh rasmi yangilandi'));
    } catch (e) {
      haptic.warn();
      flashNote((e as Error).message || tr('Rasmni yuklab bo‘lmadi'));
    } finally {
      setBusy(false);
    }
  };

  const resetPhoto = async () => {
    haptic.tap();
    setBusy(true);
    try {
      const r = await chatApi.clearPhoto(roomId);
      setInfo((cur) => (cur ? { ...cur, ...r } : cur));
      flashNote(tr('O‘quv markaz logosi qo‘yildi'));
    } catch {
      flashNote(tr('Bo‘lmadi'));
    } finally {
      setBusy(false);
    }
  };

  const openDirect = async (m: ChatMember) => {
    haptic.tap();
    try {
      const r = await chatApi.direct(m.userId);
      router.push({
        pathname: '/chat/[id]',
        params: { id: String(r.id), name: m.userName, groupId: String(r.group_id), kind: 'direct', peerId: String(m.userId), peerType: m.userType },
      });
    } catch {
      haptic.warn();
      flashNote('Shaxsiy chat ochilmadi');
    }
  };

  const actions: { icon: IconName; label: string; on: () => void }[] = [
    { icon: 'chat', label: 'Chat', on: () => (router.canGoBack() ? router.back() : router.replace('/chats')) },
  ];
  if (info?.can_manage) {
    actions.push({ icon: 'camera', label: info.photo ? tr('Yangi rasm') : tr('Rasm qo‘yish'), on: pickPhoto });
    if (info.photo) actions.push({ icon: 'school', label: 'Logoga qaytarish', on: resetPhoto });
  }

  const cell = Math.floor((Math.min(width, 640) - S.lg * 2 - 4) / 3);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + S.x3 }} keyboardShouldPersistTaps="handled">
        {/* crown */}
        <View style={{ paddingTop: insets.top + S.sm, alignItems: 'center' }}>
          <LinearGradient
            colors={[accent.deep, accent.tint, accent.glow]}
            locations={[0, 0.65, 1]}
            start={{ x: 0, y: 0.3 }}
            end={{ x: 1, y: 1 }}
            style={[StyleSheet.absoluteFill, { bottom: 64 }]}
          />
          <View style={[styles.topRow, { width: '100%' }]}>
            <Pressable
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/chats'))}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={tr('Orqaga')}
              style={({ pressed }) => pressed && { opacity: 0.6 }}>
              <Glass radius={20} strong style={styles.backBtn}>
                <Icon name="chevronLeft" size={18} color={accent.deep} />
              </Glass>
            </Pressable>
          </View>

          <Animated.View entering={FadeInDown.duration(260)} style={styles.avatarRing}>
            <Pressable
              onPress={() => (uri ? setViewer(uri) : info?.can_manage ? pickPhoto() : undefined)}
              accessibilityRole="imagebutton"
              accessibilityLabel={uri ? tr('Guruh rasmini ochish') : tr('Guruh rasmi')}>
              <GroupAvatar id={params.groupId || info?.group_id || roomId} name={title} size={112} uri={uri} />
              {busy ? (
                <View style={styles.avatarBusy}>
                  <ActivityIndicator color="#fff" />
                </View>
              ) : null}
            </Pressable>
            {info?.can_manage ? (
              <Pressable onPress={pickPhoto} style={[styles.camera, { backgroundColor: accent.tint }]} hitSlop={6} accessibilityRole="button" accessibilityLabel={tr('Guruh rasmini o‘zgartirish')}>
                <Icon name="camera" size={16} color="#fff" />
              </Pressable>
            ) : null}
          </Animated.View>
        </View>

        <View style={styles.head}>
          <Text style={[T.title, { textAlign: 'center' }]} numberOfLines={2}>
            {title}
          </Text>
          <Text style={[T.small, { textAlign: 'center' }]}>
            {members ? tr('{n} a’zo', { n: members.length }) : ' '}
            {members ? <Text style={{ color: accent.tint, fontWeight: '700' }}>{` · ${online} onlayn`}</Text> : null}
          </Text>
          {info && !info.photo ? <Text style={styles.logoNote}>{info.center_logo ? tr('O‘quv markaz logosi') : ''}</Text> : null}
        </View>

        <View style={styles.actions}>
          {actions.map((a) => (
            <Pressable key={a.label} onPress={a.on} disabled={busy} style={({ pressed }) => [{ flex: 1 }, pressed && { transform: [{ scale: 0.96 }] }]} accessibilityRole="button">
              <Glass strong radius={18} style={styles.action}>
                <Icon name={a.icon} size={20} color={accent.tint} />
                <Text style={[styles.actionText, { color: accent.deep }]} numberOfLines={1}>
                  {a.label}
                </Text>
              </Glass>
            </Pressable>
          ))}
        </View>

        {error && !info ? (
          <View style={{ paddingHorizontal: S.lg }}>
            <ErrorBox message={error} onRetry={load} />
          </View>
        ) : (
          <View style={{ paddingHorizontal: S.lg, gap: S.md }}>
            <Segmented
              value={tab}
              onChange={changeTab}
              items={[
                { key: 'members', label: tr('A’zolar') },
                { key: 'media', label: 'Rasmlar' },
                { key: 'files', label: 'Fayllar' },
              ]}
            />

            {tab === 'members' ? (
              <Animated.View entering={FadeIn.duration(160)} style={{ gap: S.sm }}>
                {(members?.length ?? 0) > 8 ? (
                  <View style={styles.search}>
                    <Icon name="search" size={16} color={C.ink3} />
                    <TextInput
                      value={q}
                      onChangeText={setQ}
                      placeholder={tr('Ism bo‘yicha qidirish')}
                      placeholderTextColor={C.ink3}
                      style={styles.searchInput}
                      accessibilityLabel={tr('A’zolarni qidirish')}
                    />
                  </View>
                ) : null}
                <Glass strong radius={22} style={{ paddingVertical: S.xs }}>
                  {!members ? (
                    <ActivityIndicator color={accent.tint} style={{ margin: S.xl }} />
                  ) : !list.length ? (
                    <Text style={[T.small, { textAlign: 'center', padding: S.xl }]}>{tr('Hech kim topilmadi')}</Text>
                  ) : (
                    list.map((item, i) => {
                      const self = sameUser(item.userId, item.userType, me.id, me.type);
                      const dm = !self && canDirect(item.userType);
                      const live = self || item.isOnline;
                      return (
                        <Pressable
                          key={`${item.userType}-${item.userId}`}
                          onPress={dm ? () => openDirect(item) : undefined}
                          disabled={!dm}
                          style={({ pressed }) => [styles.person, pressed && { backgroundColor: 'rgba(14,21,48,0.04)' }]}
                          accessibilityRole={dm ? 'button' : undefined}
                          accessibilityLabel={`${item.userName}, ${self ? tr('siz') : lastSeenLabel(item)}${dm ? ', shaxsiy yozish' : ''}`}>
                          <View>
                            <PersonAvatar name={item.userName || '?'} uri={photoOf(item.userType, item.userPhoto)} size={44} />
                            {live ? <View style={styles.dot} /> : null}
                          </View>
                          <View style={[styles.personBody, i < list.length - 1 && styles.line]}>
                            <View style={{ flex: 1, minWidth: 0 }}>
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                <Text style={[T.body, { flexShrink: 1, fontWeight: '600' }]} numberOfLines={1}>
                                  {item.userName}
                                </Text>
                                {self ? <Text style={T.small}>(siz)</Text> : null}
                              </View>
                              <Text style={[T.small, live && { color: accent.tint, fontWeight: '600' }]} numberOfLines={1}>
                                {self ? 'onlayn' : lastSeenLabel(item)}
                              </Text>
                            </View>
                            {item.role && item.role !== 'student' ? (
                              <Text style={[styles.roleText, { color: accent.tint }]} numberOfLines={1}>
                                {tr(ROLE_LABEL[item.role] ?? '')}
                              </Text>
                            ) : dm ? (
                              <Icon name="message" size={17} color={C.ink3} />
                            ) : null}
                          </View>
                        </Pressable>
                      );
                    })
                  )}
                </Glass>
              </Animated.View>
            ) : tab === 'media' ? (
              <Animated.View entering={FadeIn.duration(160)}>
                {!media.image ? (
                  <ActivityIndicator color={accent.tint} style={{ margin: S.xl }} />
                ) : !media.image.length ? (
                  <EmptyTab icon="photo" text={tr('Guruhda hali rasm yuborilmagan')} />
                ) : (
                  <View style={styles.grid}>
                    {media.image.map((m) => (
                      <Pressable key={String(m.id)} onPress={() => setViewer(chatFileUrl(m.file_url))} accessibilityRole="imagebutton" accessibilityLabel={tr('{n} yuborgan rasm', { n: m.sender_name })}>
                        <Image source={{ uri: chatFileUrl(m.file_url) }} style={{ width: cell, height: cell, backgroundColor: 'rgba(14,21,48,0.06)' }} contentFit="cover" transition={120} />
                      </Pressable>
                    ))}
                  </View>
                )}
              </Animated.View>
            ) : (
              <Animated.View entering={FadeIn.duration(160)}>
                {!media.file ? (
                  <ActivityIndicator color={accent.tint} style={{ margin: S.xl }} />
                ) : !media.file.length ? (
                  <EmptyTab icon="file" text={tr('Guruhda hali fayl yuborilmagan')} />
                ) : (
                  <Glass strong radius={22} style={{ paddingVertical: S.xs }}>
                    {media.file.map((m, i) => (
                      <Pressable
                        key={String(m.id)}
                        onPress={() => Linking.openURL(chatFileUrl(m.file_url)).catch(() => {})}
                        style={({ pressed }) => [styles.person, pressed && { backgroundColor: 'rgba(14,21,48,0.04)' }]}
                        accessibilityRole="link">
                        <View style={[styles.fileIcon, { backgroundColor: accent.soft }]}>
                          <Icon name="file" size={20} color={accent.deep} />
                        </View>
                        <View style={[styles.personBody, i < (media.file?.length ?? 0) - 1 && styles.line]}>
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <Text style={[T.body, { fontWeight: '600' }]} numberOfLines={1}>
                              {m.file_name ?? tr('Fayl')}
                            </Text>
                            <Text style={T.small} numberOfLines={1}>
                              {[m.file_size ? `${(Number(m.file_size) / 1024 / 1024).toFixed(1)} MB` : null, m.sender_name, when(m.created_at)].filter(Boolean).join(' · ')}
                            </Text>
                          </View>
                        </View>
                      </Pressable>
                    ))}
                  </Glass>
                )}
              </Animated.View>
            )}
          </View>
        )}
      </ScrollView>

      {note ? (
        <Animated.View entering={FadeInDown.duration(180)} style={[styles.toastWrap, { bottom: insets.bottom + S.xl }]} pointerEvents="none">
          <View style={styles.toast}>
            <Text style={styles.toastText}>{note}</Text>
          </View>
        </Animated.View>
      ) : null}

      <Modal visible={!!viewer} transparent animationType="fade" onRequestClose={() => setViewer(null)}>
        <Pressable style={styles.viewer} onPress={() => setViewer(null)} accessibilityLabel={tr('Yopish')}>
          {viewer ? <Image source={{ uri: viewer }} style={{ width: '100%', height: '80%' }} contentFit="contain" /> : null}
        </Pressable>
      </Modal>
    </View>
  );
}

function EmptyTab({ icon, text }: { icon: IconName; text: string }) {
  return (
    <Glass strong radius={22} style={{ alignItems: 'center', gap: S.sm, padding: S.xl }}>
      <Icon name={icon} size={26} color={C.ink3} />
      <Text style={[T.small, { textAlign: 'center' }]}>{text}</Text>
    </Glass>
  );
}

const styles = StyleSheet.create({
  topRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: S.lg, marginBottom: S.sm },
  backBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  avatarRing: { padding: 4, borderRadius: 64, backgroundColor: '#fff' },
  avatarBusy: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 56, backgroundColor: 'rgba(10,14,40,0.4)', alignItems: 'center', justifyContent: 'center' },
  camera: { position: 'absolute', right: 2, bottom: 2, width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#fff' },
  head: { alignItems: 'center', gap: 2, paddingHorizontal: S.xl, marginTop: S.md },
  logoNote: { fontSize: 12, color: C.ink3, marginTop: 2 },
  actions: { flexDirection: 'row', gap: S.sm, paddingHorizontal: S.lg, marginVertical: S.lg },
  action: { height: 64, alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 4 },
  actionText: { fontSize: 12, fontWeight: '700' },
  search: { flexDirection: 'row', alignItems: 'center', gap: S.sm, height: 44, paddingHorizontal: S.md, borderRadius: 14, backgroundColor: '#fff', borderWidth: 1, borderColor: C.line },
  searchInput: { flex: 1, height: '100%', fontSize: 15, color: C.ink, outlineStyle: 'none' } as object,
  person: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingLeft: S.lg },
  personBody: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: S.sm, paddingVertical: 11, paddingRight: S.lg, minWidth: 0 },
  line: { borderBottomWidth: StyleSheet.hairlineWidth * 2, borderBottomColor: C.line },
  dot: { position: 'absolute', right: 0, bottom: 0, width: 13, height: 13, borderRadius: 7, backgroundColor: '#22C55E', borderWidth: 2, borderColor: '#fff' },
  roleText: { fontSize: 12, fontWeight: '700', maxWidth: 120 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 2, borderRadius: 18, overflow: 'hidden' },
  fileIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  toastWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  toast: { paddingHorizontal: S.lg, paddingVertical: 10, borderRadius: 999, backgroundColor: 'rgba(14,21,48,0.86)' },
  toastText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  viewer: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', alignItems: 'center', justifyContent: 'center' },
});
