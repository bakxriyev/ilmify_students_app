import { BlurView } from 'expo-blur';
import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, FadeIn, useAnimatedStyle, useSharedValue, withSpring, withTiming, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { chatApi, msgId, REACTIONS, sameUser, type ChatMessage, type ReadReceipt } from '@/lib/chat';
import { Icon, type IconName } from '@/ui/Icon';
import { haptic } from '@/ui/kit';
import { C, S } from '@/ui/theme';
import { Bubble, type MsgItem, type Rect } from './Bubble';
import { PersonAvatar } from './look';
import { photoOf, type Accent } from './util';
import { t } from '@/lib/i18n';

export type MenuTarget = { item: MsgItem; rect: Rect };

const BAR_H = 50;
const ROW_H = 46;
const GAP = 8;
const EDGE = 10;
const MENU_W = 250;
const CONFIRM_H = 168;
const EMOJI = 40;

type Action = { icon: IconName; label: string; on: () => void; danger?: boolean };

/**
 * Telegram's message menu: the screen blurs, the held message lifts in place,
 * reactions sit above it and the actions below. It slides up if it would run off the screen.
 */
export function MessageMenu({
  target,
  me,
  accent,
  direct,
  staff,
  canPin,
  pinnedId,
  canDirect,
  onClose,
  onReact,
  onReply,
  onCopied,
  onEdit,
  onPin,
  onDelete,
  onPeople,
  onHistory,
  onDirect,
}: {
  target: MenuTarget;
  me: { id: string; type: string };
  accent: Accent;
  direct: boolean;
  /** The group's main or support teacher (or the teacher in a private chat). */
  staff: boolean;
  canPin: boolean;
  pinnedId: string | null;
  canDirect: boolean;
  onClose: () => void;
  onReact: (m: ChatMessage, emoji: string) => void;
  onReply: (m: ChatMessage) => void;
  onCopied: () => void;
  onEdit: (m: ChatMessage) => void;
  onPin: (m: ChatMessage | null) => void;
  onDelete: (m: ChatMessage) => void;
  onPeople: (m: ChatMessage) => void;
  onHistory: (m: ChatMessage) => void;
  onDirect: (m: ChatMessage) => void;
}) {
  const { item, rect } = target;
  const { m, mine } = item;
  const { width: W, height: H } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [confirm, setConfirm] = useState(false);
  const [reads, setReads] = useState<ReadReceipt[] | null>(null);
  const deleted = !!m.deleted_at;
  const canSeeReads = (mine || staff) && !Number.isNaN(msgId(m.id));

  // The parent keys the menu by message: this runs once per opening.
  useEffect(() => {
    if (!canSeeReads) return;
    let alive = true;
    chatApi
      .reads(m.id)
      .then((r) => alive && setReads(r))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [m.id, canSeeReads]);

  const close = () => onClose();
  const myReaction = (m.reactions ?? []).find((r) => sameUser(r.user_id, r.user_type, me.id, me.type))?.emoji;
  const reactionCount = m.reactions?.length ?? 0;
  const pinned = pinnedId === String(m.id);

  const actions: Action[] = [];
  if (!deleted) actions.push({ icon: 'reply', label: t('Javob berish'), on: () => onReply(m) });
  if (m.text)
    actions.push({
      icon: 'copy',
      label: t('Nusxa olish'),
      on: () => {
        Clipboard.setStringAsync(m.text ?? '').catch(() => {});
        haptic.success();
        onCopied();
      },
    });
  if (mine && !deleted && m.message_type === 'text') actions.push({ icon: 'edit', label: t('O‘zgartirish'), on: () => onEdit(m) });
  if (canPin && !deleted) actions.push({ icon: 'pushpin', label: pinned ? t('Mahkamlashni olish') : t('Mahkamlash'), on: () => onPin(pinned ? null : m) });
  if (staff && m.edited_at) actions.push({ icon: 'history', label: t('Tahrir tarixi'), on: () => onHistory(m) });
  if (!mine && canDirect && !deleted) actions.push({ icon: 'message', label: t('Shaxsiy yozish'), on: () => onDirect(m) });
  if ((mine || staff) && !deleted)
    actions.push({
      icon: 'trash',
      label: t('O‘chirish'),
      danger: true,
      on: () => {
        haptic.warn();
        setConfirm(true);
      },
    });

  // "✓✓ 4 ko‘rgan" (sender and teachers) or "3 reaksiya" (anyone): opens the full list.
  const showPeople = canSeeReads || reactionCount > 0;
  const faces = [
    ...(m.reactions ?? []).map((r) => ({ key: `${r.user_type}-${r.user_id}`, name: r.user_name, photo: undefined as string | undefined })),
    ...(reads ?? []).map((r) => ({ key: `${r.user_type}-${r.user_id}`, name: r.name, photo: photoOf(r.user_type, r.photo) })),
  ].filter((x, i, all) => all.findIndex((y) => y.key === x.key) === i);

  // Geometry: the menu's own height is known from its fixed row heights.
  const menuH = confirm ? CONFIRM_H : actions.length * ROW_H + (showPeople ? ROW_H + GAP : 0) + 12;
  const barH = deleted ? 0 : BAR_H + GAP;
  const top0 = insets.top + EDGE + barH;
  const bottom0 = H - insets.bottom - EDGE - menuH - GAP;
  const cloneH = Math.max(60, Math.min(rect.h, bottom0 - top0));
  const top = Math.min(Math.max(rect.y, top0), Math.max(top0, bottom0 - cloneH));

  const side = mine ? 'right' : 'left';
  const bubbleLeft = rect.x + (mine || direct ? 0 : 38);
  const barW = Math.min(W - EDGE * 2, REACTIONS.length * EMOJI + 12);
  const menuW = Math.min(MENU_W, W - EDGE * 2);
  const anchorX = (w: number) => (side === 'right' ? Math.min(W - EDGE - w, rect.x + rect.w - w) : Math.max(EDGE, Math.min(bubbleLeft, W - EDGE - w)));

  // The message glides from where it was to where the menu needs it.
  const lift = useSharedValue(rect.y - top);
  const scale = useSharedValue(1);
  useEffect(() => {
    lift.value = withSpring(0, { damping: 26, stiffness: 320 });
    scale.value = withTiming(1.02, { duration: 140, easing: Easing.out(Easing.quad) }, () => {
      scale.value = withSpring(1, { damping: 18, stiffness: 260 });
    });
  }, [lift, scale]);
  const cloneStyle = useAnimatedStyle(() => ({ transform: [{ translateY: lift.value }, { scale: scale.value }] }));

  const studentNote = direct ? t('Ustoz uni baribir ko‘ra oladi.') : t('Guruh ustozlari uni baribir ko‘ra oladi.');
  const staffNote = mine ? t('Boshqalardan o‘chadi; ustozlar «O‘chirildi» belgisi bilan ko‘radi.') : t('{n}ning xabari o‘quvchilardan o‘chadi; ustozlar uni ko‘rib turadi.', { n: m.sender_name.split(' ')[0] });

  return (
    <Modal visible transparent animationType="none" onRequestClose={close} statusBarTranslucent>
      <Animated.View entering={FadeIn.duration(140)} style={StyleSheet.absoluteFill}>
        {Platform.OS === 'android' ? (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(10,14,40,0.46)' }]} />
        ) : (
          <>
            <BlurView intensity={Platform.OS === 'web' ? 14 : 24} tint="dark" style={StyleSheet.absoluteFill} />
            <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(10,14,40,0.18)' }]} />
          </>
        )}
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel={t('Menyuni yopish')} />
      </Animated.View>

      {/* the lifted message */}
      <Animated.View pointerEvents="none" style={[styles.clone, { top, left: rect.x, width: rect.w, height: cloneH }, cloneStyle]}>
        <Bubble item={item} accent={accent} me={me} direct={direct} still />
      </Animated.View>

      {!deleted ? (
        <Animated.View
          entering={ZoomIn.duration(200).easing(Easing.out(Easing.back(1.4)))}
          style={[styles.bar, { top: top - BAR_H - GAP, left: anchorX(barW), width: barW }]}
          accessibilityRole="toolbar"
          accessibilityLabel={t('Reaksiya tanlash')}>
          {REACTIONS.map((e, i) => (
            <Animated.View key={e} entering={ZoomIn.delay(40 + i * 18).duration(180)}>
              <Pressable
                onPress={() => {
                  haptic.tap();
                  onReact(m, e);
                }}
                style={({ pressed }) => [styles.emoji, myReaction === e && { backgroundColor: accent.soft }, pressed && { transform: [{ scale: 1.25 }] }]}
                accessibilityRole="button"
                accessibilityLabel={`${e} reaksiya${myReaction === e ? ', tanlangan' : ''}`}>
                <Text style={styles.emojiText}>{e}</Text>
              </Pressable>
            </Animated.View>
          ))}
        </Animated.View>
      ) : null}

      <Animated.View
        entering={ZoomIn.duration(200).easing(Easing.out(Easing.quad))}
        style={[styles.menu, { top: top + cloneH + GAP, left: anchorX(menuW), width: menuW }]}>
        {confirm ? (
          <View style={styles.confirm}>
            <Text style={styles.confirmTitle}>{t('Xabarni o‘chirasizmi?')}</Text>
            <Text style={styles.confirmText}>{staff ? staffNote : studentNote}</Text>
            <View style={styles.confirmRow}>
              <Pressable onPress={() => setConfirm(false)} style={[styles.confirmBtn, { backgroundColor: C.bg }]} accessibilityRole="button">
                <Text style={[styles.confirmBtnText, { color: C.ink }]}>{t('Bekor')}</Text>
              </Pressable>
              <Pressable onPress={() => onDelete(m)} style={[styles.confirmBtn, { backgroundColor: C.absent }]} accessibilityRole="button">
                <Text style={[styles.confirmBtnText, { color: '#fff' }]}>{t('O‘chirish')}</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <>
            {showPeople ? (
              <>
                <Pressable
                  onPress={() => onPeople(m)}
                  style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                  accessibilityRole="button"
                  accessibilityLabel={t('Kimlar ko‘rgan va reaksiya bosgan')}>
                  <Icon name={canSeeReads ? 'checkAll' : 'heart'} size={19} color={C.ink} />
                  <Text style={styles.rowText} numberOfLines={1}>
                    {[
                      reactionCount ? t('{n} reaksiya', { n: reactionCount }) : null,
                      canSeeReads ? (reads ? t('{n} ko‘rgan', { n: reads.length }) : '…') : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                  <View style={styles.faces}>
                    {faces.slice(0, 3).map((f, i) => (
                      <View key={f.key} style={[styles.face, i > 0 && { marginLeft: -8 }]}>
                        <PersonAvatar name={f.name || '?'} uri={f.photo} size={22} />
                      </View>
                    ))}
                  </View>
                </Pressable>
                <View style={styles.thick} />
              </>
            ) : null}
            {actions.map((a) => (
              <Pressable
                key={a.label}
                onPress={a.on}
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                accessibilityRole="button">
                <Icon name={a.icon} size={19} color={a.danger ? C.absent : C.ink} />
                <Text style={[styles.rowText, a.danger && { color: C.absent }]}>{a.label}</Text>
              </Pressable>
            ))}
          </>
        )}
      </Animated.View>
    </Modal>
  );
}

const card = Platform.select({
  ios: { shadowColor: '#0A0E28', shadowOpacity: 0.22, shadowRadius: 18, shadowOffset: { width: 0, height: 8 } },
  android: { elevation: 10 },
  default: { boxShadow: '0 10px 30px rgba(10,14,40,0.25)' } as object,
});

const styles = StyleSheet.create({
  clone: { position: 'absolute', overflow: 'hidden' },
  bar: {
    position: 'absolute',
    height: BAR_H,
    borderRadius: BAR_H / 2,
    backgroundColor: '#fff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
    ...card,
  },
  emoji: { width: EMOJI - 2, height: EMOJI - 2, borderRadius: EMOJI / 2, alignItems: 'center', justifyContent: 'center' },
  emojiText: { fontSize: 25 },
  menu: { position: 'absolute', borderRadius: 16, backgroundColor: '#fff', paddingVertical: 6, overflow: 'hidden', ...card },
  row: { height: ROW_H, flexDirection: 'row', alignItems: 'center', gap: S.md, paddingHorizontal: S.lg },
  pressed: { backgroundColor: 'rgba(14,21,48,0.06)' },
  rowText: { flex: 1, fontSize: 16, color: C.ink, fontWeight: '500' },
  thick: { height: GAP, backgroundColor: C.bg },
  faces: { flexDirection: 'row' },
  face: { borderWidth: 1.5, borderColor: '#fff', borderRadius: 13 },
  confirm: { height: CONFIRM_H - 12, padding: S.lg, gap: S.sm, justifyContent: 'space-between' },
  confirmTitle: { fontSize: 17, fontWeight: '700', color: C.ink },
  confirmText: { fontSize: 14, lineHeight: 19, color: C.ink2 },
  confirmRow: { flexDirection: 'row', gap: S.sm },
  confirmBtn: { flex: 1, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  confirmBtnText: { fontSize: 15, fontWeight: '700' },
});
