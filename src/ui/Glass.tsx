import { BlurView } from 'expo-blur';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import type { ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { C, R, shadow } from './theme';

const LIQUID = Platform.OS === 'ios' && isLiquidGlassAvailable();

/**
 * A pane of glass over the app's coloured backdrop.
 * iOS 26+: Apple's own Liquid Glass. Older iOS and web: system blur.
 * Android: a frosted, near-opaque pane (blur there needs a fixed blur target).
 */
export function Glass({
  children,
  style,
  tint,
  strong,
  radius = R.lg,
  interactive,
}: {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  tint?: string;
  strong?: boolean;
  radius?: number;
  interactive?: boolean;
}) {
  const frame = [styles.frame, { borderRadius: radius }, shadow, style];

  if (LIQUID) {
    return (
      <GlassView
        glassEffectStyle="regular"
        tintColor={tint}
        isInteractive={interactive}
        colorScheme="light"
        style={[{ borderRadius: radius, overflow: 'hidden' }, style]}>
        {children}
      </GlassView>
    );
  }

  if (Platform.OS === 'android') {
    return (
      <View style={[frame, { backgroundColor: tint ?? (strong ? 'rgba(255,255,255,0.94)' : 'rgba(255,255,255,0.86)') }]}>
        {children}
      </View>
    );
  }

  return (
    <View style={frame}>
      <BlurView
        intensity={Platform.OS === 'web' ? 40 : 60}
        tint="light"
        style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]}
      />
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { borderRadius: radius, backgroundColor: tint ?? (strong ? C.glassStrong : C.glass) },
        ]}
      />
      {children}
    </View>
  );
}

/**
 * The coloured field the glass sits on: soft light pools in the role's accent.
 * Glass only reads as glass when there is colour behind it.
 */
export function Backdrop({ accent, glow }: { accent: string; glow: string }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: C.bg,
            backgroundImage: [
              `radial-gradient(circle at 12% 0%, ${glow}AA 0%, ${glow}00 46%)`,
              `radial-gradient(circle at 100% 22%, ${accent}55 0%, ${accent}00 42%)`,
              `radial-gradient(circle at 0% 78%, #FFC6E355 0%, #FFC6E300 40%)`,
              `radial-gradient(circle at 92% 100%, ${glow}66 0%, ${glow}00 45%)`,
            ].join(', '),
          } as ViewStyle,
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    overflow: Platform.OS === 'web' ? 'hidden' : 'visible',
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderColor: C.glassEdge,
  },
});
