import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { newsDate, newsMedia, type News } from '@/lib/feed';
import { ago } from '@/lib/format';
import { Glass } from '@/ui/Glass';
import { Icon } from '@/ui/Icon';
import { haptic, Section, Tap, useAccent } from '@/ui/kit';
import { S, T } from '@/ui/theme';
import { t } from '@/lib/i18n';
import { useFeatures } from '@/lib/lms';
import { InstagramCard } from '@/features/instagram/shared';

export function openNews(n: News) {
  haptic.tap();
  router.push({ pathname: '/news/[id]', params: { id: String(n.id) } });
}

/** The center's latest news as a horizontal shelf; hidden when there is none. */
export function NewsStrip({ items }: { items: News[] }) {
  const accent = useAccent();
  const name = useFeatures()?.instagram;
  if (!items?.length) return name ? <Section title={t('Yangiliklar')}><InstagramCard name={name} /></Section> : null;
  return (
    <Section
      title={t('Yangiliklar')}
      action={
        items.length > 1 ? (
          <Pressable onPress={() => router.push('/news')} hitSlop={8} accessibilityRole="link" style={({ pressed }) => pressed && { opacity: 0.6 }}>
            <Text style={[styles.all, { color: accent.tint }]}>{t('Hammasi')}</Text>
          </Pressable>
        ) : null
      }>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginHorizontal: -S.lg }}
        contentContainerStyle={{ paddingHorizontal: S.lg, gap: S.md }}
        snapToInterval={280 + S.md}
        decelerationRate="fast">
        {items.slice(0, 8).map((n) => {
          const img = n.media_type === 'video' ? undefined : newsMedia(n);
          const when = newsDate(n);
          return (
            <Tap key={n.id} onPress={() => openNews(n)} scaleTo={0.98} accessibilityRole="button" accessibilityLabel={n.title}>
              <Glass strong style={styles.card}>
                {img ? (
                  <Image source={{ uri: img }} style={styles.img} contentFit="cover" transition={200} />
                ) : (
                  <View style={[styles.img, styles.noImg, { backgroundColor: accent.soft }]}>
                    <Icon name={n.media_type === 'video' ? 'play' : 'news'} size={30} color={accent.tint} />
                  </View>
                )}
                <View style={{ padding: S.lg, gap: 4 }}>
                  <Text style={T.head} numberOfLines={2}>
                    {n.title}
                  </Text>
                  {n.description ? (
                    <Text style={T.sub} numberOfLines={2}>
                      {n.description}
                    </Text>
                  ) : null}
                  {when ? <Text style={[T.tiny, { marginTop: 2 }]}>{ago(when)}</Text> : null}
                </View>
              </Glass>
            </Tap>
          );
        })}
      </ScrollView>
      {name ? <InstagramCard name={name} /> : null}
    </Section>
  );
}

const styles = StyleSheet.create({
  all: { fontSize: 15, fontWeight: '700' },
  card: { width: 280, height: 290, overflow: 'hidden' },
  img: { width: '100%', height: 150, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  noImg: { alignItems: 'center', justifyContent: 'center' },
});
