import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, Text, View } from 'react-native';
import { Embed } from '@/features/instagram/Embed';
import { IG_COLORS, IgMark, igUrl } from '@/features/instagram/shared';
import { markSeen } from '@/lib/feed';
import { t } from '@/lib/i18n';
import { haptic, Screen, Tap } from '@/ui/kit';
import { C, S, T } from '@/ui/theme';

const POST = /^(p|reel)\/[A-Za-z0-9_-]+$/;
const NAME = /^[a-z0-9._]{1,30}$/;

/** The center's Instagram inside the app: its latest posts, or one post the admin has picked. */
export default function InstagramScreen() {
  const p = useLocalSearchParams<{ name?: string; post?: string; id?: string; title?: string }>();
  const path = p.post && POST.test(p.post) ? p.post : p.name && NAME.test(p.name) ? p.name : null;
  const [height, setHeight] = useState(0);
  const [late, setLate] = useState(false);
  const [failed, setFailed] = useState(false);
  const onHeight = useCallback((h: number) => setHeight(h), []);
  const onFail = useCallback(() => setFailed(true), []);

  useEffect(() => {
    if (p.id) markSeen(Number(p.id));
  }, [p.id]);
  useEffect(() => {
    const x = setTimeout(() => setLate(true), 15_000);
    return () => clearTimeout(x);
  }, []);

  const broken = !path || failed || (late && !height);
  return (
    <Screen back title={p.title || (p.post ? 'Instagram' : `@${p.name ?? ''}`)} subtitle={p.post ? undefined : t('Oxirgi postlar')}>
      <View style={styles.card}>
        {broken ? (
          <View style={styles.middle} accessibilityRole="alert">
            <IgMark size={40} color={C.ink3} />
            <Text style={[T.head, { textAlign: 'center' }]}>{t('Post ochilmadi')}</Text>
            <Text style={[T.sub, { textAlign: 'center' }]}>{t('Internetni tekshiring yoki Instagram ilovasida oching.')}</Text>
          </View>
        ) : (
          <>
            <Embed path={path} height={height || 440} title="Instagram" onHeight={onHeight} onFail={onFail} />
            {!height ? (
              <View style={[StyleSheet.absoluteFill, styles.wait]} pointerEvents="none">
                <ActivityIndicator color={IG_COLORS[1]} />
              </View>
            ) : null}
          </>
        )}
      </View>
      {path ? (
        <Tap
          onPress={() => {
            haptic.tap();
            Linking.openURL(igUrl(path)).catch(() => {});
          }}
          accessibilityRole="link">
          <LinearGradient colors={IG_COLORS} start={{ x: 0, y: 1 }} end={{ x: 1, y: 0 }} style={styles.open}>
            <IgMark size={22} />
            <Text style={styles.openText}>{t('Instagramda ochish')}</Text>
          </LinearGradient>
        </Tap>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 24, overflow: 'hidden', backgroundColor: '#fff', boxShadow: '0 18px 36px -20px rgba(14,21,48,0.45)' },
  middle: { minHeight: 300, alignItems: 'center', justifyContent: 'center', gap: S.md, padding: S.xl },
  wait: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' },
  open: { height: 54, borderRadius: 27, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: S.sm + 2 },
  openText: { color: '#fff', fontSize: 17, fontWeight: '800', letterSpacing: -0.2 },
});
