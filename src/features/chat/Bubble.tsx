import { Image } from 'expo-image';
import type React from 'react';
import { useRef, type ReactNode } from 'react';
import { Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { FadeIn, FadeInDown, interpolate, useAnimatedStyle, useSharedValue, withSpring, ZoomIn } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { chatFileUrl, type ChatMessage } from '@/lib/chat';
import { Icon } from '@/ui/Icon';
import { haptic } from '@/ui/kit';
import { C, R, S } from '@/ui/theme';
import { nameColor, PersonAvatar } from './look';
import { groupReactions, hm, photoOf, quoteText, type Accent } from './util';
import { t } from '@/lib/i18n';

export type MsgItem = { kind: 'msg'; m: ChatMessage; mine: boolean; head: boolean; tail: boolean };
export type Rect = { x: number; y: number; w: number; h: number };

/** How far left a message must travel before letting go replies to it. */
const REPLY_AT = 56;

/**
 * Telegram's swipe-to-reply: drag a message left, a reply arrow fills in, let go past the
 * threshold and the composer quotes it. Vertical scrolling wins whenever the finger moves up or down first.
 */
function SwipeReply({ enabled, onReply, color, children }: { enabled: boolean; onReply: () => void; color: string; children: ReactNode }) {
  const x = useSharedValue(0);
  const armed = useSharedValue(false);
  const tick = () => haptic.light();
  const pan = Gesture.Pan()
    .enabled(enabled)
    .activeOffsetX([-12, 10000])
    .failOffsetY([-14, 14])
    .onUpdate((e) => {
      // A little resistance past the threshold, like a rubber band.
      const raw = Math.min(0, e.translationX);
      x.value = raw < -REPLY_AT ? -REPLY_AT + (raw + REPLY_AT) * 0.35 : raw;
      if (!armed.value && x.value <= -REPLY_AT) {
        armed.value = true;
        scheduleOnRN(tick);
      } else if (armed.value && x.value > -REPLY_AT) armed.value = false;
    })
    .onEnd(() => {
      if (x.value <= -REPLY_AT) scheduleOnRN(onReply);
      armed.value = false;
      x.value = withSpring(0, { damping: 22, stiffness: 280 });
    });
  const row = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const icon = useAnimatedStyle(() => {
    const p = interpolate(x.value, [0, -REPLY_AT], [0, 1], 'clamp');
    return { opacity: p, transform: [{ scale: 0.5 + p * 0.5 }] };
  });
  return (
    <GestureDetector gesture={pan}>
      <View>
        <Animated.View style={[styles.replyHint, { backgroundColor: color }, icon]} pointerEvents="none">
          <Icon name="reply" size={15} color="#fff" />
        </Animated.View>
        <Animated.View style={row}>{children}</Animated.View>
      </View>
    </GestureDetector>
  );
}

function Ticks({ m, color }: { m: ChatMessage; color: string }) {
  if (m.pending) return <Icon name="clock" size={11} color={color} />;
  if (m.failed) return null;
  const read = (m.read_count ?? 0) > 0;
  return (
    <View style={{ flexDirection: 'row' }} accessibilityLabel={read ? t('O‘qilgan') : t('Yuborilgan')}>
      <Icon name="check" size={11} color={color} weight="bold" />
      {read ? <Icon name="check" size={11} color={color} weight="bold" style={{ marginLeft: -6 }} /> : null}
    </View>
  );
}

export function Bubble({
  item,
  accent,
  me,
  direct,
  flash,
  still,
  onImage,
  onRetry,
  onMenu,
  onReply,
  onReact,
  onReactors,
  onQuote,
}: {
  item: MsgItem;
  accent: Accent;
  me: { id: string; type: string };
  direct: boolean;
  flash?: boolean;
  /** A copy drawn above the menu's backdrop: no gestures, no entrance. */
  still?: boolean;
  onImage?: (uri: string) => void;
  onRetry?: (m: ChatMessage) => void;
  onMenu?: (m: ChatMessage, rect: Rect) => void;
  onReply?: (m: ChatMessage) => void;
  onReact?: (m: ChatMessage, emoji: string) => void;
  onReactors?: (m: ChatMessage, emoji: string, rect: Rect) => void;
  onQuote?: (id: number | string) => void;
}) {
  const { m, mine, head, tail } = item;
  const lineRef = useRef<React.ComponentRef<typeof View>>(null);
  const lastTap = useRef(0);
  const deleted = !!m.deleted_at;
  const live = !still && !m.pending && !m.failed && !deleted;
  const teacher = m.sender_type === 'teacher';
  const photo = photoOf(m.sender_type, m.sender_photo);
  const isImage = m.message_type === 'image' && m.file_url;
  const reactions = groupReactions(m, me);
  const overImage = isImage && !m.text && !reactions.length;
  const metaColor = overImage ? '#fff' : mine ? 'rgba(255,255,255,0.85)' : C.ink3;
  const showName = !mine && head && !direct;
  const corner = mine
    ? { borderBottomRightRadius: tail ? 6 : 18, borderTopRightRadius: head ? 18 : 6 }
    : { borderBottomLeftRadius: tail ? 6 : 18, borderTopLeftRadius: head ? 18 : 6 };

  const measure = (then: (r: Rect) => void) => {
    lineRef.current?.measureInWindow((x, y, w, h) => then({ x, y, w, h }));
  };
  const openMenu = () => {
    if (still || m.pending || m.failed || !onMenu) return;
    haptic.light();
    measure((r) => onMenu(m, r));
  };

  const meta = (
    <View style={styles.meta}>
      {m.edited_at && !deleted ? <Text style={[styles.time, { color: metaColor }]}>{t('tahrirlangan')}</Text> : null}
      <Text style={[styles.time, { color: metaColor }]}>{hm(m.created_at)}</Text>
      {mine ? <Ticks m={m} color={metaColor} /> : null}
    </View>
  );

  const q = m.reply_to;
  const body = (
    <Animated.View
      ref={lineRef}
      entering={still ? undefined : m.pending ? FadeInDown.duration(220) : FadeIn.duration(160)}
      style={[
        styles.line,
        { justifyContent: mine ? 'flex-end' : 'flex-start', marginTop: still ? 0 : head ? S.sm : 2 },
        flash && { backgroundColor: 'rgba(255,255,255,0.5)', borderRadius: 14 },
      ]}>
      {!mine && !direct ? <View style={styles.avatarSlot}>{tail ? <PersonAvatar name={m.sender_name || '?'} uri={photo} size={32} /> : null}</View> : null}

      <View style={{ maxWidth: '80%', alignItems: mine ? 'flex-end' : 'flex-start' }}>
        <Pressable
          disabled={still}
          onLongPress={openMenu}
          delayLongPress={300}
          onPress={() => {
            // Double tap replies, like Telegram's "quick reply".
            const now = Date.now();
            if (live && onReply && now - lastTap.current < 300) {
              haptic.light();
              onReply(m);
              lastTap.current = 0;
            } else lastTap.current = now;
          }}
          accessibilityHint="Ikki marta bosing yoki chapga suring: javob berish. Uzoq bosing: amallar"
          style={[
            styles.bubble,
            mine ? { backgroundColor: accent.tint } : styles.theirs,
            corner,
            isImage ? { padding: 3 } : null,
            (m.failed || deleted) && { opacity: 0.62 },
          ]}>
          {deleted ? (
            <View style={[styles.deletedTag, isImage && { marginHorizontal: 6, marginTop: 6 }]}>
              <Icon name="trash" size={12} color={mine ? '#fff' : C.absent} />
              <Text style={[styles.deletedText, mine && { color: '#fff' }]} numberOfLines={1}>
                {t('O‘chirildi')}{m.deleted_by_name ? ` · ${m.deleted_by_name}` : ''}
              </Text>
            </View>
          ) : null}

          {showName ? (
            <View style={[styles.nameRow, isImage && { paddingHorizontal: 9, paddingTop: 5 }]}>
              <Text style={[styles.name, { color: nameColor(m.sender_name || '?') }]} numberOfLines={1}>
                {m.sender_name || t('Foydalanuvchi')}
              </Text>
              {teacher ? (
                <View style={[styles.role, { backgroundColor: accent.soft }]}>
                  <Text style={[styles.roleText, { color: accent.deep }]}>{t('Ustoz')}</Text>
                </View>
              ) : null}
            </View>
          ) : null}

          {q ? (
            <Pressable
              disabled={still}
              onPress={() => onQuote?.(q.id)}
              onLongPress={openMenu}
              style={[styles.quote, { backgroundColor: mine ? 'rgba(255,255,255,0.18)' : accent.soft }, isImage && { marginHorizontal: 6, marginTop: 6 }]}
              accessibilityRole="button"
              accessibilityLabel={t('Javob: {n}. Xabarga o‘tish', { n: q.sender_name })}>
              <View style={[styles.quoteBar, { backgroundColor: mine ? '#fff' : nameColor(q.sender_name || '?') }]} />
              {q.message_type === 'image' && q.file_url && !q.deleted ? (
                <Image source={{ uri: chatFileUrl(q.file_url) }} style={styles.quoteImg} contentFit="cover" />
              ) : null}
              <View style={{ flexShrink: 1, minWidth: 0 }}>
                <Text style={[styles.quoteName, { color: mine ? '#fff' : nameColor(q.sender_name || '?') }]} numberOfLines={1}>
                  {q.sender_name}
                </Text>
                <Text style={[styles.quoteText, mine && { color: 'rgba(255,255,255,0.9)' }, q.deleted && { fontStyle: 'italic' }]} numberOfLines={1}>
                  {quoteText(q)}
                </Text>
              </View>
            </Pressable>
          ) : null}

          {isImage ? (
            <Pressable disabled={still} onPress={() => onImage?.(chatFileUrl(m.file_url))} onLongPress={openMenu} accessibilityRole="imagebutton" accessibilityLabel={t('Rasmni ochish')}>
              <Image source={{ uri: chatFileUrl(m.file_url) }} style={styles.image} contentFit="cover" transition={150} />
              {overImage ? <View style={styles.imageMeta}>{meta}</View> : null}
            </Pressable>
          ) : m.message_type === 'file' ? (
            <Pressable
              disabled={still}
              onPress={() => Linking.openURL(chatFileUrl(m.file_url)).catch(() => {})}
              onLongPress={openMenu}
              style={styles.file}
              accessibilityRole="link">
              <View style={[styles.fileIcon, { backgroundColor: mine ? 'rgba(255,255,255,0.22)' : accent.soft }]}>
                <Icon name="file" size={18} color={mine ? '#fff' : accent.deep} />
              </View>
              <View style={{ flexShrink: 1 }}>
                <Text style={[styles.text, mine && { color: '#fff' }, { fontWeight: '600' }]} numberOfLines={1}>
                  {m.file_name ?? t('Fayl')}
                </Text>
                {m.file_size ? (
                  <Text style={[styles.time, mine && { color: 'rgba(255,255,255,0.78)' }]}>{(Number(m.file_size) / 1024 / 1024).toFixed(1)} MB</Text>
                ) : null}
              </View>
            </Pressable>
          ) : null}

          {m.text ? (
            <View style={[styles.textRow, isImage && { paddingHorizontal: 9, paddingBottom: 4, paddingTop: 4 }]}>
              <Text style={[styles.text, mine && { color: '#fff' }]}>{m.text}</Text>
              {!reactions.length ? <View style={styles.metaInline}>{meta}</View> : null}
            </View>
          ) : null}

          {reactions.length ? (
            <View style={[styles.reactRow, isImage && { paddingHorizontal: 6, paddingBottom: 4 }]}>
              {reactions.map((r) => (
                <ReactionChip
                  key={r.emoji}
                  r={r}
                  mine={mine}
                  accent={accent}
                  disabled={!live}
                  onPress={() => {
                    haptic.tap();
                    onReact?.(m, r.emoji);
                  }}
                  onLong={(rect) => onReactors?.(m, r.emoji, rect)}
                />
              ))}
              <View style={styles.metaInline}>{meta}</View>
            </View>
          ) : !m.text && !isImage ? (
            <View style={{ alignSelf: 'flex-end' }}>{meta}</View>
          ) : null}
        </Pressable>

        {m.failed ? (
          <Pressable onPress={() => onRetry?.(m)} hitSlop={6} accessibilityRole="button">
            <Text style={styles.failed}>{t('Yuborilmadi · qayta urinish')}</Text>
          </Pressable>
        ) : null}
      </View>
    </Animated.View>
  );

  if (still) return body;
  return (
    <SwipeReply enabled={live && !!onReply} onReply={() => onReply?.(m)} color={accent.tint}>
      {body}
    </SwipeReply>
  );
}

/** Tap: add or take back your reaction. Hold: who reacted and when. */
function ReactionChip({
  r,
  mine,
  accent,
  disabled,
  onPress,
  onLong,
}: {
  r: { emoji: string; count: number; mine: boolean };
  mine: boolean;
  accent: Accent;
  disabled: boolean;
  onPress: () => void;
  onLong: (rect: Rect) => void;
}) {
  const ref = useRef<React.ComponentRef<typeof View>>(null);
  return (
    <Pressable
      ref={ref}
      disabled={disabled}
      onPress={onPress}
      onLongPress={() => {
        haptic.light();
        ref.current?.measureInWindow((x, y, w, h) => onLong({ x, y, w, h }));
      }}
      delayLongPress={300}
      style={({ pressed }) => [
        styles.reactChip,
        mine ? { backgroundColor: r.mine ? '#fff' : 'rgba(255,255,255,0.2)' } : { backgroundColor: r.mine ? accent.tint : accent.soft },
        pressed && { transform: [{ scale: 0.94 }] },
      ]}
      accessibilityRole="button"
      accessibilityLabel={`${r.emoji} ${r.count}${r.mine ? `, ${t('sizniki')}` : ''}`}
      accessibilityHint="Uzoq bosing: kimlar bosganini ko‘rish">
      <Animated.Text entering={ZoomIn.duration(180)} style={styles.reactEmoji}>
        {r.emoji}
      </Animated.Text>
      <Text style={[styles.reactCount, { color: mine ? (r.mine ? accent.tint : '#fff') : r.mine ? '#fff' : accent.deep }]}>{r.count}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  replyHint: {
    position: 'absolute',
    right: 10,
    top: '50%',
    marginTop: -15,
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  line: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  avatarSlot: { width: 32 },
  bubble: { borderRadius: 18, paddingHorizontal: 12, paddingTop: 7, paddingBottom: 7, overflow: 'hidden', maxWidth: '100%' },
  theirs: {
    backgroundColor: '#fff',
    ...Platform.select({
      ios: { shadowColor: '#1A2350', shadowOpacity: 0.1, shadowRadius: 4, shadowOffset: { width: 0, height: 1 } },
      android: { elevation: 1 },
      default: { boxShadow: '0 1px 3px rgba(26,35,80,0.12)' } as object,
    }),
  },
  deletedTag: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 3 },
  deletedText: { fontSize: 12, fontWeight: '700', color: C.absent, flexShrink: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 },
  name: { fontSize: 13, fontWeight: '700', flexShrink: 1 },
  role: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: 6 },
  roleText: { fontSize: 10, fontWeight: '800' },
  quote: { flexDirection: 'row', alignItems: 'center', gap: 7, borderRadius: 8, paddingVertical: 4, paddingRight: 10, marginBottom: 4, marginTop: 2, overflow: 'hidden', minWidth: 140 },
  quoteBar: { width: 3, alignSelf: 'stretch' },
  quoteImg: { width: 32, height: 32, borderRadius: 4 },
  quoteName: { fontSize: 13, fontWeight: '700' },
  quoteText: { fontSize: 13, color: C.ink2 },
  textRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'flex-start', columnGap: 8 },
  text: { fontSize: 16, lineHeight: 21, color: C.ink },
  metaInline: { marginBottom: -1, marginLeft: 'auto' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  time: { fontSize: 11, color: C.ink3, fontVariant: ['tabular-nums'] },
  image: { width: 230, height: 230, borderRadius: 15, backgroundColor: 'rgba(14,21,48,0.06)' },
  imageMeta: { position: 'absolute', right: 8, bottom: 8, paddingHorizontal: 7, paddingVertical: 2, borderRadius: R.pill, backgroundColor: 'rgba(0,0,0,0.38)' },
  reactRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 5, marginTop: 5 },
  reactChip: { flexDirection: 'row', alignItems: 'center', gap: 3, height: 26, paddingHorizontal: 8, borderRadius: 13 },
  reactEmoji: { fontSize: 14 },
  reactCount: { fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'] },
  file: { flexDirection: 'row', alignItems: 'center', gap: S.sm, paddingVertical: 2, minWidth: 180 },
  fileIcon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  failed: { fontSize: 12, color: C.absent, fontWeight: '700', marginTop: 3, backgroundColor: 'rgba(255,255,255,0.85)', paddingHorizontal: 6, borderRadius: 6, overflow: 'hidden' },
});
