import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { go } from '@/features/learn/shared';
import { referralApi, rewardMark } from '@/features/referral/shared';
import { useNextBooking } from '@/features/support/shared';
import { useAuth } from '@/lib/auth';
import { t } from '@/lib/i18n';
import { hasSpeaking, useFeatures } from '@/lib/lms';
import { useLoad } from '@/lib/use-load';
import { haptic, Section } from '@/ui/kit';
import { S } from '@/ui/theme';
import { SERVICE, type ServiceKey } from './service-look';

interface Item { key: ServiceKey; href: string; label: string; hint?: string }

/** One big tile, a pair or three small ones per row, so every number of services fills its rows. */
const ROWS: Record<number, number[]> = { 1: [1], 2: [2], 3: [1, 2], 4: [1, 3], 5: [2, 3], 6: [1, 2, 3] };

/**
 * The student's (or the parent's) services: each has a colour and a 3D object of its own, in two groups.
 * What shows depends on what the center has switched on.
 */
export function Services() {
  const f = useFeatures();
  const { role } = useAuth();
  const student = role === 'student';
  const booking = useNextBooking(student && !!f?.support_booking);
  const invite = useLoad(() => (student && f?.referral ? referralApi.me() : Promise.resolve(null)), [student, !!f?.referral], 60_000).data;
  if (!f) return null;

  const study: Item[] = [];
  if (f.homework_mode === 'units') study.push({ key: 'lessons', href: '/learn', label: t('Darslar'), hint: t('Unitlar va uy ishlari') });
  if (f.homework_mode === 'simple') study.push({ key: 'homework', href: '/learn/homework', label: t('Uy vazifasi'), hint: t('Topshirish') });
  if (student && hasSpeaking(f)) study.push({ key: 'speaking', href: '/speaking', label: 'Speaking', hint: t('Jonli suhbat') });
  if (student && f.cd_mock) study.push({ key: 'mock', href: '/exams', label: 'IELTS mock', hint: t('Yozilish va natijalar') });
  if (f.homework_mode !== 'off') study.push({ key: 'journal', href: '/learn/journal', label: t('Jurnal'), hint: t('Baholar') });

  const more: Item[] = [];
  if (student && f.support_booking) more.push({ key: 'support', href: '/support', label: t('Support bron'), hint: booking ?? t('Bo‘sh vaqtni tanlang') });
  if (student && f.referral) more.push({ key: 'referral', href: '/referral', label: t('Do‘st taklifi'), hint: invite?.enabled ? t('Mukofot: {r}', { r: rewardMark(invite.reward) }) : t('O‘z havolangiz bilan') });
  if (f.coins) more.push({ key: 'market', href: '/learn/market', label: t('Coin market'), hint: t('Sovg‘alar') });
  if (student) more.push({ key: 'map', href: '/live-map', label: t('Xarita'), hint: t('Kim qayerda') });
  if (student) more.push({ key: 'ranking', href: '/ranking', label: t('Reyting'), hint: t('Tangalar, ball va o‘rningiz') });

  return (
    <>
      <Group title={t('O‘qish')} items={study} />
      <Group title={t('Imkoniyatlar')} items={more} />
    </>
  );
}

function Group({ title, items }: { title: string; items: Item[] }) {
  if (!items.length) return null;
  const sizes = ROWS[items.length] ?? [items.length];
  const rows = sizes.map((n, i) => items.slice(sizes.slice(0, i).reduce((a, b) => a + b, 0), sizes.slice(0, i + 1).reduce((a, b) => a + b, 0)));
  return (
    <Section title={title}>
      <View style={styles.rows}>
        {rows.map((row) => (
          <View key={row[0].key} style={styles.row}>
            {row.map((x) => <Tile key={x.key} item={x} size={row.length === 1 ? 'wide' : row.length === 2 ? 'half' : 'third'} />)}
          </View>
        ))}
      </View>
    </Section>
  );
}

const DEPTH = 5;
const press = { duration: 90, easing: Easing.out(Easing.quad) };

/** A thick coloured key: the face goes down into its own edge while it is held. */
function Tile({ item, size }: { item: Item; size: 'wide' | 'half' | 'third' }) {
  const look = SERVICE[item.key];
  const { width } = useWindowDimensions();
  // Three tiles in a row leave little room for their names on the smallest phones.
  const fit = size === 'wide' ? null : size === 'half' ? { fontSize: width < 350 ? 14.5 : width < 400 ? 16 : 17.5 } : { fontSize: width < 350 ? 11.5 : 14 };
  const down = useSharedValue(0);
  const face = useAnimatedStyle(() => ({ transform: [{ translateY: down.value }] }));
  return (
    <Pressable
      style={styles.key}
      onPressIn={() => down.set(withTiming(DEPTH - 1, press))}
      onPressOut={() => down.set(withTiming(0, { ...press, duration: 160 }))}
      onPress={() => {
        haptic.tap();
        if (item.href.startsWith('/learn')) go(item.href);
        else router.push(item.href as never);
      }}
      accessibilityRole="button"
      accessibilityLabel={item.hint ? `${item.label}. ${item.hint}` : item.label}>
      <View style={[styles.edge, { backgroundColor: look.edge, boxShadow: `0 14px 22px -12px ${look.edge}99` }]} />
      <Animated.View style={face}>
        <LinearGradient colors={look.face} start={{ x: 0.2, y: 0 }} end={{ x: 0.5, y: 1 }} style={[styles.face, styles[size]]}>
          <View style={styles.clip} pointerEvents="none">
            <View style={[styles.glow, glow[size]]} />
          </View>
          <Text style={[text[size], fit, { color: look.ink }]} numberOfLines={size === 'wide' ? 2 : 1} adjustsFontSizeToFit={size !== 'wide'} minimumFontScale={0.8}>
            {item.label}
          </Text>
          {size !== 'third' && item.hint ? <Text style={[styles.hint, { color: look.ink }]} numberOfLines={2}>{item.hint}</Text> : null}
        </LinearGradient>
        <Image source={look.image} style={art[size]} contentFit="contain" accessible={false} pointerEvents="none" />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Room above each row for the objects that stand out of their tiles.
  rows: { gap: S.xl + 2, paddingTop: S.md },
  row: { flexDirection: 'row', gap: S.md },
  key: { flex: 1, paddingBottom: DEPTH },
  edge: { position: 'absolute', left: 0, right: 0, top: DEPTH + 20, bottom: 0, borderRadius: 26 },
  face: { borderRadius: 26, justifyContent: 'flex-end', boxShadow: 'inset 0 1.5px 0 rgba(255,255,255,0.38)' },
  clip: { ...StyleSheet.absoluteFill, borderRadius: 26, overflow: 'hidden' },
  glow: { position: 'absolute', backgroundColor: 'rgba(255,255,255,0.13)', borderRadius: 999 },
  wide: { height: 118, paddingLeft: S.xl, paddingRight: 150, justifyContent: 'center' },
  half: { height: 140, padding: 14 },
  third: { height: 112, paddingHorizontal: 4, paddingBottom: 13, alignItems: 'center' },
  hint: { marginTop: 2, fontSize: 13, lineHeight: 17, fontWeight: '600' },
});
const text = StyleSheet.create({
  wide: { fontSize: 25, lineHeight: 30, fontWeight: '800', letterSpacing: -0.5 },
  half: { fontSize: 18, lineHeight: 22, fontWeight: '800', letterSpacing: -0.3 },
  third: { fontSize: 14, lineHeight: 18, fontWeight: '800', letterSpacing: -0.2, textAlign: 'center' },
});
const art = StyleSheet.create({
  wide: { position: 'absolute', right: 10, top: -20, width: 136, height: 136 },
  half: { position: 'absolute', right: 8, top: -22, width: 94, height: 94 },
  third: { position: 'absolute', alignSelf: 'center', top: -16, width: 88, height: 88 },
});
const glow = StyleSheet.create({
  wide: { right: -30, top: -40, width: 200, height: 200 },
  half: { right: -34, top: -44, width: 150, height: 150 },
  third: { alignSelf: 'center', top: -50, width: 124, height: 124 },
});

/** The same object on a small tile of its colour, for menus. */
export function ServiceMark({ service, size = 40 }: { service: ServiceKey; size?: number }) {
  const look = SERVICE[service];
  return (
    <LinearGradient colors={look.face} style={{ width: size, height: size, borderRadius: size * 0.32, alignItems: 'center', justifyContent: 'center' }}>
      <Image source={look.image} style={{ width: size * 0.82, height: size * 0.82 }} contentFit="contain" accessible={false} />
    </LinearGradient>
  );
}
