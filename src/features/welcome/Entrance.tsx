import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { StyleSheet, Text, useWindowDimensions, View, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useAuth } from '@/lib/auth';
import type { Role } from '@/lib/config';
import { t } from '@/lib/i18n';
import { play } from '@/lib/sound';
import { haptic } from '@/ui/kit';
import { ACCENT } from '@/ui/theme';

/** The moments of the entrance, in ms on one clock. */
const COVERED = 460;
const HOLD = 2150;
const LEAVE = 420;
const WORD = 'Ilmify'.split('');
const rise = Easing.bezierFn(0.23, 1, 0.32, 1);

/** Plays once after a successful sign-in, over everything. */
export function Entrance() {
  const { welcome } = useAuth();
  return welcome ? <Play role={welcome.role} name={welcome.name} /> : null;
}

/**
 * The role's colour rises over the sign-in sheet, the emblem lands with the chime, the name is
 * written letter by letter, and the cover lifts off the app that was opened underneath. One clock
 * on the UI thread, transforms and opacity only: opening the app's first screen on the JS thread
 * cannot make it stutter.
 */
function Play({ role, name }: { role: Role; name: string }) {
  const { enter, endWelcome } = useAuth();
  const { height } = useWindowDimensions();
  const calm = useReducedMotion();
  const a = ACCENT[role];
  const clock = useSharedValue(0);
  const leave = useSharedValue(0);

  useEffect(() => {
    play('intro');
    const lift = () => {
      leave.set(
        withTiming(1, { duration: LEAVE, easing: Easing.bezier(0.5, 0, 0.2, 1) }, () => {
          'worklet';
          scheduleOnRN(endWelcome);
        }),
      );
    };
    clock.set(
      withTiming(HOLD, { duration: HOLD, easing: Easing.linear }, () => {
        'worklet';
        scheduleOnRN(lift);
      }),
    );
    const open = setTimeout(enter, COVERED);
    const land = setTimeout(() => haptic.light(), 430);
    // Should an animation callback ever be lost, the app must still open.
    const safety = setTimeout(endWelcome, HOLD + LEAVE + 2500);
    return () => {
      clearTimeout(open);
      clearTimeout(land);
      clearTimeout(safety);
    };
  }, [clock, leave, enter, endWelcome]);

  const cover = useAnimatedStyle(() => {
    const p = rise(Math.min(1, clock.value / COVERED));
    return {
      opacity: (calm ? p : 1) * (1 - leave.value),
      transform: [{ translateY: calm ? 0 : (1 - p) * height }, { scale: calm ? 1 : 1 + leave.value * 0.08 }],
    };
  });
  const mark = useAnimatedStyle(() => {
    const p = interpolate(clock.value, [260, 760], [0, 1], 'clamp');
    const s = Easing.out(Easing.back(1.5))(p);
    return { opacity: interpolate(p, [0, 0.4], [0, 1], 'clamp'), transform: [{ scale: calm ? 1 : 0.55 + 0.45 * s }] };
  });
  const greet = useAnimatedStyle(() => {
    const p = Easing.out(Easing.cubic)(interpolate(clock.value, [980, 1380], [0, 1], 'clamp'));
    return { opacity: p, transform: [{ translateY: calm ? 0 : (1 - p) * 14 }] };
  });

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.root, cover]} accessibilityViewIsModal accessibilityLabel={`${t('Xush kelibsiz')}, ${name}`}>
      <LinearGradient colors={[a.deep, a.tint, a.glow]} locations={[0, 0.58, 1]} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={StyleSheet.absoluteFill} />
      {calm ? null : (
        <View pointerEvents="none" style={styles.center}>
          <Ring clock={clock} at={420} />
          <Ring clock={clock} at={620} />
          <Ring clock={clock} at={820} />
        </View>
      )}
      <Animated.View style={[styles.mark, mark]}>
        <Image source={require('@/assets/brand/splash-emblem.png')} style={{ width: 66, height: 78 }} contentFit="contain" />
      </Animated.View>
      <View style={styles.word}>
        {WORD.map((c, i) => (
          <Letter key={i} c={c} i={i} clock={clock} calm={calm} />
        ))}
      </View>
      <Animated.View style={[styles.greet, greet]}>
        <Text style={styles.hello} maxFontSizeMultiplier={1.2}>{t('Xush kelibsiz')}</Text>
        <Text style={styles.name} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} maxFontSizeMultiplier={1.2}>{name}</Text>
      </Animated.View>
    </Animated.View>
  );
}

function Letter({ c, i, clock, calm }: { c: string; i: number; clock: SharedValue<number>; calm: boolean }) {
  const style = useAnimatedStyle(() => {
    const from = 560 + i * 48;
    const p = Easing.out(Easing.cubic)(interpolate(clock.value, [from, from + 420], [0, 1], 'clamp'));
    return { opacity: p, transform: [{ translateY: calm ? 0 : (1 - p) * 30 }] };
  });
  return <Animated.Text style={[styles.letter, style]} allowFontScaling={false}>{c}</Animated.Text>;
}

/** A light ripple from the emblem as it lands. */
function Ring({ clock, at }: { clock: SharedValue<number>; at: number }) {
  const style = useAnimatedStyle(() => {
    const p = Easing.out(Easing.quad)(interpolate(clock.value, [at, at + 1100], [0, 1], 'clamp'));
    return { opacity: p === 0 ? 0 : 0.34 * (1 - p), transform: [{ scale: 0.35 + p * 1.15 }] };
  });
  return <Animated.View style={[styles.ring, style]} />;
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', marginTop: -150 },
  ring: { position: 'absolute', width: 380, height: 380, borderRadius: 190, borderWidth: 2, borderColor: '#fff' },
  mark: {
    width: 128,
    height: 128,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.42)',
    boxShadow: '0 28px 60px -20px rgba(5,10,40,0.6)',
  } as ViewStyle,
  word: { flexDirection: 'row', marginTop: 22 },
  letter: { fontSize: 54, lineHeight: 62, fontWeight: '800', letterSpacing: -1.6, color: '#fff' },
  greet: { alignSelf: 'stretch', alignItems: 'center', marginTop: 10, gap: 2, paddingHorizontal: 32 },
  hello: { fontSize: 17, lineHeight: 22, color: 'rgba(255,255,255,0.84)' },
  name: { maxWidth: '100%', textAlign: 'center', fontSize: 24, lineHeight: 30, fontWeight: '700', letterSpacing: -0.4, color: '#fff' },
});
