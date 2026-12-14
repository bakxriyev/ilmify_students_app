import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { feedApi, newsDate, newsMedia } from '@/lib/feed';
import { dayKey, dayLabel } from '@/lib/format';
import { useLoad } from '@/lib/use-load';
import { Glass } from '@/ui/Glass';
import { Icon } from '@/ui/Icon';
import { ErrorBox, Loading, Screen, useAccent } from '@/ui/kit';
import { S, T } from '@/ui/theme';
import { t } from '@/lib/i18n';

/** One news post in full: the photo or video, the date and the whole text. */
export default function NewsDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const accent = useAccent();
  const q = useLoad(() => feedApi.newsOne(id), [id]);
  const [zoom, setZoom] = useState(false);
  // The photo keeps its own shape (within 4:5 and 2:1), so text on a poster is never cropped.
  const [ratio, setRatio] = useState(4 / 3);
  const n = q.data;
  const media = n ? newsMedia(n) : undefined;
  const when = n ? newsDate(n) : '';

  return (
    <Screen back title="Yangilik" subtitle={when ? dayLabel(dayKey(when)) : undefined} refreshing={q.refreshing} onRefresh={q.refresh}>
      {q.loading ? (
        <Loading />
      ) : q.error && !n ? (
        <ErrorBox message={q.error} onRetry={q.reload} />
      ) : n ? (
        <Animated.View entering={FadeInDown.duration(260)}>
          <Glass strong radius={26} style={{ overflow: 'hidden' }}>
            {media && n.media_type === 'video' ? (
              <NewsVideo uri={media} />
            ) : media ? (
              <Pressable onPress={() => setZoom(true)} accessibilityRole="imagebutton" accessibilityLabel="Rasmni kattalashtirish">
                <Image
                  source={{ uri: media }}
                  style={[styles.media, { aspectRatio: ratio }]}
                  contentFit="cover"
                  transition={200}
                  onLoad={(e) => e.source.width && e.source.height && setRatio(Math.min(2, Math.max(0.8, e.source.width / e.source.height)))}
                />
              </Pressable>
            ) : null}
            <View style={styles.body}>
              <Text style={[T.title, { fontSize: 24, lineHeight: 30 }]} accessibilityRole="header">
                {n.title}
              </Text>
              <View style={styles.meta}>
                <Icon name="calendar" size={14} color={accent.tint} />
                <Text style={[T.small, { color: accent.tint, fontWeight: '700' }]}>{when ? dayLabel(dayKey(when)) : ''}</Text>
              </View>
              {n.description ? (
                <Text style={[T.body, { lineHeight: 25, marginTop: S.sm }]} selectable>
                  {n.description}
                </Text>
              ) : null}
            </View>
          </Glass>
        </Animated.View>
      ) : null}

      <Modal visible={zoom} transparent animationType="fade" onRequestClose={() => setZoom(false)}>
        <Pressable style={styles.viewer} onPress={() => setZoom(false)} accessibilityLabel={t('Yopish')}>
          {media ? <Image source={{ uri: media }} style={{ width: '100%', height: '80%' }} contentFit="contain" /> : null}
        </Pressable>
      </Modal>
    </Screen>
  );
}

function NewsVideo({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = false;
  });
  return <VideoView player={player} style={styles.media} contentFit="cover" nativeControls fullscreenOptions={{ enable: true }} />;
}

const styles = StyleSheet.create({
  media: { width: '100%', aspectRatio: 4 / 3, backgroundColor: 'rgba(14,21,48,0.06)' },
  body: { padding: S.lg, gap: S.xs },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  viewer: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', alignItems: 'center', justifyContent: 'center' },
});
