import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { t } from '@/lib/i18n';
import { Icon } from '@/ui/Icon';
import { haptic, Tap } from '@/ui/kit';
import { S } from '@/ui/theme';

export const IG_COLORS = ['#F9A03F', '#E1306C', '#8A3AC8'] as const;

/** Instagram's public page for a profile (`name`) or a post (`p/CODE`, `reel/CODE`). */
export const igUrl = (path: string) => `https://www.instagram.com/${path}/`;
/** Its embed page: works for public accounts without anyone signing in. */
export const igEmbed = (path: string) => `${igUrl(path)}${path.includes('/') ? 'embed/captioned/' : 'embed/'}`;

export const openInstagram = (p: { name?: string; post?: string; id?: number; title?: string }) => {
  haptic.tap();
  router.push({ pathname: '/instagram', params: { ...(p.name ? { name: p.name } : {}), ...(p.post ? { post: p.post } : {}), ...(p.id ? { id: String(p.id) } : {}), ...(p.title ? { title: p.title } : {}) } } as never);
};

/** The camera mark, drawn so that it takes any size and colour. */
export function IgMark({ size, color = '#fff' }: { size: number; color?: string }) {
  const w = Math.max(1.5, size * 0.09);
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.29, borderWidth: w, borderColor: color, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: size * 0.44, height: size * 0.44, borderRadius: size, borderWidth: w, borderColor: color }} />
      <View style={{ position: 'absolute', right: size * 0.1, top: size * 0.1, width: size * 0.11, height: size * 0.11, borderRadius: size, backgroundColor: color }} />
    </View>
  );
}

/** The way to the center's Instagram from the news. */
export function InstagramCard({ name }: { name: string }) {
  return (
    <Tap onPress={() => openInstagram({ name })} scaleTo={0.98} accessibilityRole="button" accessibilityLabel={t('Instagram postlari')}>
      <LinearGradient colors={IG_COLORS} start={{ x: 0, y: 1 }} end={{ x: 1, y: 0 }} style={styles.card}>
        <IgMark size={38} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.title} numberOfLines={1}>{t('Instagram postlari')}</Text>
          <Text style={styles.name} numberOfLines={1}>@{name}</Text>
        </View>
        <Icon name="chevronRight" size={16} color="#fff" />
      </LinearGradient>
    </Tap>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: S.md + 2, borderRadius: 24, padding: S.lg, boxShadow: '0 14px 26px -14px rgba(193,53,132,0.8)' },
  title: { color: '#fff', fontSize: 17, lineHeight: 22, fontWeight: '800', letterSpacing: -0.3 },
  name: { color: '#fff', fontSize: 14, lineHeight: 19, fontWeight: '600' },
});
