import React, { forwardRef, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import Animated, {
  Easing,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Icon, type IconName } from '@/ui/Icon';
import { useAccent } from '@/ui/kit';
import { C, R, S } from '@/ui/theme';

const EASE = Easing.bezier(0.23, 1, 0.32, 1);

type Props = Omit<TextInputProps, 'style'> & {
  label: string;
  /** Text before the input, e.g. "+998". */
  prefix?: string;
  icon?: IconName;
  invalid?: boolean;
  /** Shows a check at the end once the value is complete. */
  valid?: boolean;
  /** Adds the show/hide toggle and hides the text. */
  secret?: boolean;
  trailing?: ReactNode;
};

/**
 * A sign-in field: label above, a soft grey well that turns white with an accent border and a
 * quiet halo on focus. Colours move on the UI thread, so typing never waits for them.
 * The whole field, label and icons included, is one target that focuses the input: a tap beside the
 * text must open the keyboard, never close it.
 */
export const AuthField = forwardRef<
  React.ComponentRef<typeof TextInput>,
  Props
>(function AuthField(
  {
    label,
    prefix,
    icon,
    invalid,
    valid,
    secret,
    trailing,
    onFocus,
    onBlur,
    ...input
  },
  ref,
) {
  const accent = useAccent();
  const inner = useRef<React.ComponentRef<typeof TextInput>>(null);
  const attach = useCallback(
    (el: React.ComponentRef<typeof TextInput> | null) => {
      inner.current = el;
      if (typeof ref === 'function') ref(el);
      else if (ref) ref.current = el;
    },
    [ref],
  );
  const [focused, setFocused] = useState(false);
  const [show, setShow] = useState(false);
  const f = useSharedValue(0);
  const bad = useSharedValue(0);

  useEffect(() => {
    bad.set(withTiming(invalid ? 1 : 0, { duration: 160, easing: EASE }));
  }, [invalid, bad]);

  const well = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(f.value, [0, 1], [C.bg, '#FFFFFF']),
    borderColor: interpolateColor(
      bad.value,
      [0, 1],
      [
        interpolateColor(f.value, [0, 1], ['rgba(14,21,48,0.06)', accent.tint]),
        C.absent,
      ],
    ),
  }));
  const halo = useAnimatedStyle(() => ({
    opacity: Math.max(f.value, bad.value) * 0.9,
    transform: [{ scale: 0.97 + 0.03 * Math.max(f.value, bad.value) }],
    backgroundColor: interpolateColor(
      bad.value,
      [0, 1],
      [accent.soft, C.absentSoft],
    ),
  }));

  const ok = useSharedValue(0);
  const done = !!valid && !invalid;
  useEffect(() => {
    ok.set(withTiming(done ? 1 : 0, { duration: 200, easing: EASE }));
  }, [done, ok]);
  const okStyle = useAnimatedStyle(() => ({
    opacity: ok.value,
    transform: [{ scale: 0.6 + 0.4 * ok.value }],
  }));

  const tint = invalid ? C.absent : focused ? accent.tint : C.ink3;

  return (
    <Pressable
      accessible={false}
      onPress={() => inner.current?.focus()}
      style={{ gap: S.sm }}
    >
      <Text style={[styles.label, focused && { color: accent.deep }]}>
        {label}
      </Text>
      <View>
        <Animated.View pointerEvents="none" style={[styles.halo, halo]} />
        <Animated.View style={[styles.well, well]}>
          {prefix ? (
            <>
              <Text style={styles.prefix}>{prefix}</Text>
              <View style={styles.sep} />
            </>
          ) : icon ? (
            <Icon name={icon} size={18} color={tint} />
          ) : null}
          <TextInput
            ref={attach}
            maxFontSizeMultiplier={1.15}
            {...input}
            secureTextEntry={secret ? !show : input.secureTextEntry}
            onFocus={(e) => {
              setFocused(true);
              f.set(withTiming(1, { duration: 180, easing: EASE }));
              onFocus?.(e);
            }}
            onBlur={(e) => {
              setFocused(false);
              f.set(withTiming(0, { duration: 220, easing: EASE }));
              onBlur?.(e);
            }}
            placeholderTextColor={C.ink3}
            selectionColor={accent.tint}
            cursorColor={accent.tint}
            accessibilityLabel={input.accessibilityLabel ?? label}
            style={styles.input}
          />
          {/* Always there, only its opacity changes: nothing next to the input mounts while typing. */}
          {valid !== undefined ? (
            <Animated.View
              pointerEvents="none"
              style={[styles.end, okStyle]}
            >
              <View style={[styles.ok, { backgroundColor: accent.tint }]}>
                <Icon name="check" size={13} color="#fff" />
              </View>
            </Animated.View>
          ) : null}
          {secret ? (
            <Pressable
              onPress={() => setShow((v) => !v)}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={
                show ? 'Parolni yashirish' : 'Parolni ko‘rsatish'
              }
              style={({ pressed }) => [
                styles.end,
                { opacity: pressed ? 0.5 : 1 },
              ]}
            >
              <Icon
                name={show ? 'eyeOff' : 'eye'}
                size={20}
                color={focused ? accent.tint : C.ink3}
              />
            </Pressable>
          ) : null}
          {trailing}
        </Animated.View>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: C.ink2,
    letterSpacing: -0.1,
  },
  halo: {
    position: 'absolute',
    top: -4,
    left: -4,
    right: -4,
    bottom: -4,
    borderRadius: R.md + 4,
  },
  well: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: S.sm,
    height: 58,
    borderRadius: R.md,
    paddingLeft: S.lg,
    paddingRight: S.sm,
    borderWidth: 1.5,
  },
  prefix: {
    fontSize: 17,
    fontWeight: '700',
    color: C.ink,
    fontVariant: ['tabular-nums'],
  },
  sep: {
    width: 1,
    height: 22,
    backgroundColor: 'rgba(14,21,48,0.12)',
    marginHorizontal: 2,
  },
  input: {
    flex: 1,
    height: '100%',
    fontSize: 17,
    color: C.ink,
    fontVariant: ['tabular-nums'],
    paddingVertical: 0,
    outlineStyle: 'none',
  } as object,
  end: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ok: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
