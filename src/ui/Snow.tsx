import { useMemo } from 'react';
import { StyleSheet, useWindowDimensions, View, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useFrameCallback, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { isWinter, usePref } from '@/lib/prefs';

/**
 * Winter snow over the app. One clock on the UI thread drives every flake, and only transforms
 * change, so it costs no layout and touches pass straight through.
 */
const COUNT = 22;

interface Flake { x: number; y: number; size: number; speed: number; sway: number; rate: number; phase: number; alpha: number; star: boolean }

/** A fixed spread (golden-ratio steps), so flakes never clump and nothing is random at render. */
function make(w: number, h: number): Flake[] {
  return Array.from({ length: COUNT }, (_, i) => {
    const a = (i * 0.618034) % 1;
    const b = (i * 0.754878) % 1;
    const c = (i * 0.569841) % 1;
    const near = c * c;
    const star = i % 5 === 2;
    return {
      x: a * w,
      y: b * (h + 40),
      size: star ? 9 + near * 5 : 3.5 + near * 5,
      speed: 22 + near * 34,
      sway: 8 + b * 16,
      rate: 0.4 + a * 0.6,
      phase: c * 6.28,
      alpha: star ? 0.7 : 0.6 + near * 0.35,
      star,
    };
  });
}

export function Snow() {
  const on = usePref('snow');
  return on && isWinter() ? <Fall /> : null;
}

function Fall() {
  const { width, height } = useWindowDimensions();
  const flakes = useMemo(() => make(width, height), [width, height]);
  const clock = useSharedValue(0);
  useFrameCallback((f) => {
    clock.value += Math.min(f.timeSincePreviousFrame ?? 16, 50) / 1000;
  });
  return (
    <View pointerEvents="none" style={styles.wrap} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {flakes.map((f, i) => (
        <One key={i} f={f} clock={clock} height={height} />
      ))}
    </View>
  );
}

function One({ f, clock, height }: { f: Flake; clock: SharedValue<number>; height: number }) {
  const style = useAnimatedStyle(() => {
    const t = clock.value;
    return {
      transform: [
        { translateX: f.x + Math.sin(t * f.rate + f.phase) * f.sway },
        { translateY: ((f.y + t * f.speed) % (height + 40)) - 20 },
        { rotate: `${f.star ? t * 24 + f.phase * 57 : 0}deg` },
      ],
    };
  });
  if (f.star)
    return (
      <Animated.View style={[styles.flake, { width: f.size, height: f.size, opacity: f.alpha }, style]}>
        {[0, 60, 120].map((r) => (
          <View key={r} style={[styles.arm, { left: f.size / 2 - 0.9, height: f.size, transform: [{ rotate: `${r}deg` }] }]} />
        ))}
      </Animated.View>
    );
  return <Animated.View style={[styles.flake, styles.dot, { width: f.size, height: f.size, borderRadius: f.size / 2, opacity: f.alpha }, style]} />;
}

// White snow needs a cold shadow to be seen on white cards.
const cold = { boxShadow: '0 1px 3px rgba(58,92,146,0.55)' } as ViewStyle;
const styles = StyleSheet.create({
  wrap: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  flake: { position: 'absolute', left: 0, top: 0 },
  dot: { backgroundColor: '#fff', ...cold },
  arm: { position: 'absolute', top: 0, width: 1.8, borderRadius: 1, backgroundColor: '#fff', ...cold },
});
