import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { centerLogo, storyMedia, useStories, type Story } from '@/lib/feed';
import { Glass } from '@/ui/Glass';
import { Icon } from '@/ui/Icon';
import { haptic, useAccent } from '@/ui/kit';
import { C, S } from '@/ui/theme';
import { t } from '@/lib/i18n';
import { useFeatures } from '@/lib/lms';
import { IG_COLORS, IgMark, openInstagram } from '@/features/instagram/shared';

const SIZE = 68;

/**
 * The center's stories as rings above the home screen: a coloured ring until watched,
 * a quiet grey one after. Hidden when the center has posted none.
 */
export function StoriesRow() {
  const { stories } = useStories();
  const accent = useAccent();
  const name = useFeatures()?.instagram;
  if (!stories?.length && !name) return null;

  const open = (s: Story) => {
    if (s.instagram) return openInstagram({ post: s.instagram, id: s.id, title: s.title });
    haptic.tap();
    router.push({ pathname: '/stories', params: { start: String(s.id) } });
  };

  return (
    // The first card on the home screen: it overlaps the coloured header like every other first card.
    <Animated.View entering={FadeIn.duration(220)}>
      <Glass strong radius={26} style={{ paddingVertical: S.md }}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: S.md, gap: S.sm }}
        accessibilityRole="list"
        accessibilityLabel={t('Storylar')}>
        {name ? (
          <Pressable onPress={() => openInstagram({ name })} style={({ pressed }) => [styles.item, pressed && { transform: [{ scale: 0.95 }] }]} accessibilityRole="button" accessibilityLabel={t('Instagram postlari')}>
            <LinearGradient colors={IG_COLORS} start={{ x: 0, y: 1 }} end={{ x: 1, y: 0 }} style={styles.ring} />
            <LinearGradient colors={IG_COLORS} start={{ x: 0, y: 1 }} end={{ x: 1, y: 0 }} style={styles.inner}>
              <IgMark size={30} />
            </LinearGradient>
            <Text style={styles.label} numberOfLines={1}>Instagram</Text>
          </Pressable>
        ) : null}
        {(stories ?? []).map((s) => {
          const ig = !!s.instagram;
          const video = ig ? s.instagram!.startsWith('reel/') : s.media_type === 'video';
          const thumb = ig || video ? centerLogo(s.center_logo) : storyMedia(s);
          return (
            <Pressable
              key={s.id}
              onPress={() => open(s)}
              style={({ pressed }) => [styles.item, pressed && { transform: [{ scale: 0.95 }] }]}
              accessibilityRole="button"
              accessibilityLabel={`${s.title || 'Story'}${s.seen ? '' : t(', yangi')}`}>
              {s.seen ? (
                <View style={[styles.ring, styles.seenRing]} />
              ) : (
                <LinearGradient colors={ig ? IG_COLORS : [accent.glow, accent.tint, accent.deep]} start={{ x: 0, y: 1 }} end={{ x: 1, y: 0 }} style={styles.ring} />
              )}
              <View style={styles.inner}>
                {thumb ? <Image source={{ uri: thumb }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} /> : null}
                {video && !ig ? (
                  <View style={styles.play}>
                    <Icon name="play" size={12} color="#fff" />
                  </View>
                ) : null}
              </View>
              {ig ? (
                <LinearGradient colors={IG_COLORS} start={{ x: 0, y: 1 }} end={{ x: 1, y: 0 }} style={styles.badge}>
                  {video ? <Icon name="play" size={11} color="#fff" /> : <IgMark size={13} />}
                </LinearGradient>
              ) : null}
              <Text style={[styles.label, s.seen && { color: C.ink3, fontWeight: '500' }]} numberOfLines={1}>
                {s.title || s.center_name || 'Story'}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
      </Glass>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  item: { width: SIZE + 8, alignItems: 'center', gap: 6 },
  ring: { position: 'absolute', top: 0, width: SIZE + 6, height: SIZE + 6, borderRadius: (SIZE + 6) / 2 },
  seenRing: { borderWidth: 2, borderColor: 'rgba(14,21,48,0.16)' },
  inner: {
    marginTop: 3,
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    borderWidth: 3,
    borderColor: '#fff',
    backgroundColor: C.bg,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: { position: 'absolute', right: 2, top: SIZE - 20, width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  play: { width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 12, fontWeight: '700', color: C.ink, maxWidth: SIZE + 8, textAlign: 'center' },
});
