import { useEventListener } from 'expo';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useVideoPlayer, VideoView, type VideoPlayer } from 'expo-video';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  Easing,
  FadeIn,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  ZoomIn,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { centerLogo, markSeen, storyMedia, toggleLike, useStories, type Story } from '@/lib/feed';
import { ago } from '@/lib/format';
import { Icon } from '@/ui/Icon';
import { haptic } from '@/ui/kit';
import { t } from '@/lib/i18n';

/** How long a photo stays up. */
const PHOTO_MS = 6000;

/**
 * Full-screen stories, as in Telegram and Instagram: bars across the top, tap the right
 * side for the next story and the left for the previous, hold to pause, swipe down to close.
 */
export default function StoriesScreen() {
  const { start } = useLocalSearchParams<{ start?: string }>();
  const { stories: all } = useStories();
  // Instagram posts open on a screen of their own.
  const stories = useMemo(() => all?.filter((s) => !s.instagram) ?? null, [all]);
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  // The order is fixed when the viewer opens, so watching a story never reshuffles it.
  const [frozen] = useState(() => stories?.map((s) => s.id) ?? null);
  const ids = useMemo(() => frozen ?? stories?.map((s) => s.id) ?? [], [frozen, stories]);
  const [index, setIndex] = useState(() => Math.max(0, ids.indexOf(Number(start))));
  const [round, setRound] = useState(0);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(Platform.OS === 'web');
  const held = useRef(false);
  const progress = useSharedValue(0);
  const drag = useSharedValue(0);

  const story: Story | undefined = stories?.find((s) => s.id === ids[index]);
  const count = ids.length;

  const close = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, []);

  const next = useCallback(() => {
    progress.set(0);
    if (index + 1 < count) setIndex(index + 1);
    else close();
  }, [index, count, close, progress]);

  const prev = useCallback(() => {
    progress.set(0);
    if (index > 0) setIndex(index - 1);
    else setRound((r) => r + 1); // the first story starts over
  }, [index, progress]);

  // Watched as soon as it is on screen.
  useEffect(() => {
    if (story) markSeen(story.id);
  }, [story]);

  // The next photo is already loaded when its turn comes.
  useEffect(() => {
    const n = stories?.find((s) => s.id === ids[index + 1]);
    if (n && n.media_type === 'image') {
      const uri = storyMedia(n);
      if (uri) Image.prefetch(uri).catch(() => {});
    }
  }, [index, ids, stories]);

  // Keyboard on the web: arrows move, space pauses, Escape closes.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') next();
      else if (e.key === 'ArrowLeft') prev();
      else if (e.key === 'Escape') close();
      else if (e.key === ' ') setPaused((p) => !p);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, prev, close]);

  // Swipe down to close; the story shrinks a little as it follows the finger.
  const pan = Gesture.Pan()
    .activeOffsetY([-1000, 14])
    .failOffsetX([-24, 24])
    .onUpdate((e) => {
      drag.value = Math.max(0, e.translationY);
    })
    .onEnd((e) => {
      if (drag.value > 120 || e.velocityY > 900) scheduleOnRN(close);
      else drag.value = withSpring(0, { damping: 20, stiffness: 240 });
    });
  const sheet = useAnimatedStyle(() => ({
    transform: [{ translateY: drag.value }, { scale: interpolate(drag.value, [0, height], [1, 0.86], 'clamp') }],
    borderRadius: interpolate(drag.value, [0, 60], [0, 24], 'clamp'),
  }));
  const backdrop = useAnimatedStyle(() => ({ opacity: interpolate(drag.value, [0, height * 0.6], [1, 0], 'clamp') }));

  if (!story) {
    return (
      <View style={[styles.root, { alignItems: 'center', justifyContent: 'center' }]}>
        {stories && !stories.length ? <Text style={styles.empty}>{t('Storylar yo‘q')}</Text> : <ActivityIndicator color="#fff" />}
        <Pressable onPress={close} style={[styles.closeAlone, { top: insets.top + 12 }]} accessibilityRole="button" accessibilityLabel={t('Yopish')}>
          <Icon name="close" size={22} color="#fff" />
        </Pressable>
      </View>
    );
  }

  const uri = storyMedia(story) ?? '';
  const logo = centerLogo(story.center_logo);
  const caption = story.title || story.description;

  return (
    <View style={styles.root}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#000' }, backdrop]} />
      <GestureDetector gesture={pan}>
        <Animated.View style={[StyleSheet.absoluteFill, { overflow: 'hidden', backgroundColor: '#000' }, sheet]}>
          {/* media */}
          {story.media_type === 'video' ? (
            <VideoStory key={`${story.id}-${round}`} uri={uri} progress={progress} paused={paused} muted={muted} onDone={next} />
          ) : (
            <PhotoStory key={`${story.id}-${round}`} uri={uri} progress={progress} paused={paused} onDone={next} />
          )}

          {/* tap zones: left third back, the rest forward; hold anywhere to pause */}
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={(e) => {
              if (held.current) return;
              const x = e.nativeEvent.pageX ?? e.nativeEvent.locationX;
              haptic.tap();
              if (x < width * 0.3) prev();
              else next();
            }}
            onLongPress={() => {
              held.current = true;
              setPaused(true);
            }}
            delayLongPress={180}
            onPressOut={() => {
              if (!held.current) return;
              setPaused(false);
              // Let the press end without counting as a tap.
              setTimeout(() => {
                held.current = false;
              }, 0);
            }}
            accessibilityRole="button"
            accessibilityLabel={t('Keyingi story')}
            accessibilityHint="Chap tomonni bosing: oldingisi. Bosib turing: pauza"
          />

          {/* top: bars, center, close */}
          <Animated.View style={[styles.top, { paddingTop: insets.top + 8 }, paused && { opacity: 0 }]} pointerEvents="box-none">
            <LinearGradient colors={['rgba(0,0,0,0.55)', 'rgba(0,0,0,0)']} style={StyleSheet.absoluteFill} pointerEvents="none" />
            <View style={styles.bars} pointerEvents="none">
              {ids.map((id, i) => (
                <Bar key={id} state={i < index ? 'done' : i > index ? 'todo' : 'now'} progress={progress} />
              ))}
            </View>
            <View style={styles.headRow}>
              <View style={styles.logo}>
                {logo ? <Image source={{ uri: logo }} style={StyleSheet.absoluteFill} contentFit="cover" /> : <Icon name="school" size={16} color="#fff" />}
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.center} numberOfLines={1}>
                  {story.center_name || t('O‘quv markaz')}
                </Text>
                <Text style={styles.when}>{ago(story.created_at)}</Text>
              </View>
              {story.media_type === 'video' ? (
                <Pressable onPress={() => setMuted((m) => !m)} hitSlop={10} style={styles.iconBtn} accessibilityRole="button" accessibilityLabel={muted ? 'Ovozni yoqish' : t('Ovozni o‘chirish')}>
                  <Icon name={muted ? 'volumeOff' : 'volumeOn'} size={20} color="#fff" />
                </Pressable>
              ) : null}
              <Pressable onPress={close} hitSlop={10} style={styles.iconBtn} accessibilityRole="button" accessibilityLabel={t('Yopish')}>
                <Icon name="close" size={22} color="#fff" />
              </Pressable>
            </View>
          </Animated.View>

          {/* bottom: caption and like */}
          <View style={[styles.bottom, { paddingBottom: insets.bottom + 18 }, paused && { opacity: 0 }]} pointerEvents="box-none">
            <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.78)']} style={StyleSheet.absoluteFill} pointerEvents="none" />
            <View style={{ flex: 1, minWidth: 0, gap: 4 }} pointerEvents="none">
              {story.title ? (
                <Text style={styles.title} numberOfLines={3}>
                  {story.title}
                </Text>
              ) : null}
              {story.description ? (
                <Text style={styles.desc} numberOfLines={caption === story.description ? 10 : 7}>
                  {story.description}
                </Text>
              ) : null}
            </View>
            <Pressable
              onPress={() => {
                haptic.light();
                toggleLike(story.id);
              }}
              hitSlop={10}
              style={({ pressed }) => [styles.like, pressed && { transform: [{ scale: 0.88 }] }]}
              accessibilityRole="button"
              accessibilityState={{ selected: !!story.liked }}
              accessibilityLabel={story.liked ? t('Yoqdi (bekor qilish)') : 'Yoqdi'}>
              <Animated.View key={story.liked ? 'on' : 'off'} entering={story.liked ? ZoomIn.springify().damping(12) : FadeIn.duration(120)}>
                <Icon name={story.liked ? 'heartFill' : 'heart'} size={26} color={story.liked ? '#FF3B5C' : '#fff'} />
              </Animated.View>
            </Pressable>
          </View>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

/** One segment of the progress bar across the top. */
function Bar({ state, progress }: { state: 'done' | 'now' | 'todo'; progress: SharedValue<number> }) {
  const fill = useAnimatedStyle(() => ({ width: `${(state === 'done' ? 1 : state === 'todo' ? 0 : progress.value) * 100}%` }));
  return (
    <View style={styles.bar}>
      <Animated.View style={[styles.barFill, fill]} />
    </View>
  );
}

/** Calls the latest `fn` through a function that never changes, so timers needn't restart. */
function useLatest(fn: () => void) {
  const ref = useRef(fn);
  useEffect(() => {
    ref.current = fn;
  });
  return useCallback(() => ref.current(), []);
}

function PhotoStory({ uri, progress, paused, onDone }: { uri: string; progress: SharedValue<number>; paused: boolean; onDone: () => void }) {
  const [ready, setReady] = useState(false);
  const done = useLatest(onDone);

  useEffect(() => {
    progress.set(0);
  }, [progress]);

  // The clock runs only once the photo is on screen, and stops while held.
  useEffect(() => {
    if (!ready || paused) {
      cancelAnimation(progress);
      return;
    }
    const left = (1 - progress.get()) * PHOTO_MS;
    progress.set(
      withTiming(1, { duration: left, easing: Easing.linear }, (finished) => {
        if (finished) scheduleOnRN(done);
      }),
    );
    return () => cancelAnimation(progress);
  }, [ready, paused, progress, done]);

  return (
    <>
      {/* the same photo, blurred, fills the edges around a portrait or square image */}
      <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" blurRadius={40} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.25)' }]} />
      <Image
        source={{ uri }}
        style={StyleSheet.absoluteFill}
        contentFit="contain"
        transition={120}
        onLoad={() => setReady(true)}
        onError={() => setReady(true)}
        accessibilityIgnoresInvertColors
      />
      {!ready ? <ActivityIndicator color="#fff" style={StyleSheet.absoluteFill} /> : null}
    </>
  );
}

/** The player is a native object; it is meant to be set this way. */
function setVolume(p: VideoPlayer, muted: boolean) {
  p.muted = muted;
}

function VideoStory({
  uri,
  progress,
  paused,
  muted,
  onDone,
}: {
  uri: string;
  progress: SharedValue<number>;
  paused: boolean;
  muted: boolean;
  onDone: () => void;
}) {
  const done = useLatest(onDone);
  const player = useVideoPlayer(uri, (p) => {
    p.loop = false;
    p.muted = Platform.OS === 'web';
    p.timeUpdateEventInterval = 0.1;
    p.play();
  });

  useEffect(() => {
    progress.set(0);
  }, [progress]);

  useEventListener(player, 'timeUpdate', ({ currentTime }) => {
    const d = player.duration;
    if (d > 0) progress.set(withTiming(Math.min(1, currentTime / d), { duration: 100, easing: Easing.linear }));
  });
  useEventListener(player, 'playToEnd', done);

  useEffect(() => {
    if (paused) player.pause();
    else player.play();
  }, [paused, player]);

  useEffect(() => {
    setVolume(player, muted);
  }, [muted, player]);

  return <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="contain" nativeControls={false} />;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  empty: { color: '#fff', fontSize: 16, fontWeight: '600' },
  closeAlone: { position: 'absolute', right: 16, width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  top: { position: 'absolute', left: 0, right: 0, top: 0, paddingHorizontal: 10, paddingBottom: 24 },
  bars: { flexDirection: 'row', gap: 4 },
  bar: { flex: 1, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.35)', overflow: 'hidden' },
  barFill: { height: '100%', backgroundColor: '#fff', borderRadius: 2 },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, paddingHorizontal: 2 },
  logo: { width: 36, height: 36, borderRadius: 18, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.8)' },
  center: { color: '#fff', fontSize: 15, fontWeight: '700' },
  when: { color: 'rgba(255,255,255,0.75)', fontSize: 12, fontWeight: '500' },
  iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 80, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'flex-end', gap: 14 },
  title: { color: '#fff', fontSize: 21, lineHeight: 27, fontWeight: '800', letterSpacing: -0.3 },
  desc: { color: 'rgba(255,255,255,0.92)', fontSize: 15, lineHeight: 21 },
  like: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.14)' },
});
