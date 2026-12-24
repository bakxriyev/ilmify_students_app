import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { feedApi, newsDate, newsMedia } from '@/lib/feed';
import { ago } from '@/lib/format';
import { useLoad } from '@/lib/use-load';
import { openNews } from '@/features/shared/NewsStrip';
import { Glass } from '@/ui/Glass';
import { Icon } from '@/ui/Icon';
import { Empty, ErrorBox, Loading, Screen, Tap, useAccent } from '@/ui/kit';
import { S, T } from '@/ui/theme';
import { t } from '@/lib/i18n';
import { useFeatures } from '@/lib/lms';
import { InstagramCard } from '@/features/instagram/shared';

/** Every news post from the reader's own center, newest first. */
export default function NewsList() {
  const accent = useAccent();
  const q = useLoad(() => feedApi.news(), []);
  const name = useFeatures()?.instagram;

  return (
    <Screen back title={t('Yangiliklar')} subtitle={t('O‘quv markazingizdan')} refreshing={q.refreshing} onRefresh={q.refresh}>
      {name ? <InstagramCard name={name} /> : null}
      {q.loading ? (
        <Loading />
      ) : q.error && !q.data ? (
        <ErrorBox message={q.error} onRetry={q.reload} />
      ) : !q.data?.length ? (
        <Empty icon="news" title={t('Hali yangilik yo‘q')} text={t('O‘quv markazingiz yangilik e’lon qilganda shu yerda ko‘rinadi.')} />
      ) : (
        q.data.map((n, i) => {
          const img = n.media_type === 'video' ? undefined : newsMedia(n);
          const when = newsDate(n);
          return (
            <Animated.View key={n.id} entering={FadeInDown.delay(Math.min(i, 6) * 40).duration(240)}>
              <Tap onPress={() => openNews(n)} scaleTo={0.985} accessibilityRole="button" accessibilityLabel={n.title}>
                <Glass strong radius={24} style={{ overflow: 'hidden' }}>
                  {img ? <Image source={{ uri: img }} style={styles.img} contentFit="cover" transition={200} /> : null}
                  <View style={styles.body}>
                    {!img ? (
                      <View style={[styles.badge, { backgroundColor: accent.soft }]}>
                        <Icon name={n.media_type === 'video' ? 'play' : 'news'} size={18} color={accent.tint} />
                      </View>
                    ) : null}
                    <View style={{ flex: 1, gap: 4 }}>
                      <Text style={T.head}>{n.title}</Text>
                      {n.description ? (
                        <Text style={T.sub} numberOfLines={3}>
                          {n.description}
                        </Text>
                      ) : null}
                      {when ? <Text style={[T.tiny, { marginTop: 2 }]}>{ago(when)}</Text> : null}
                    </View>
                  </View>
                </Glass>
              </Tap>
            </Animated.View>
          );
        })
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  img: { width: '100%', aspectRatio: 16 / 9 },
  body: { flexDirection: 'row', gap: S.md, padding: S.lg },
  badge: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
