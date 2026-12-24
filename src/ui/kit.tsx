import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type PressableProps,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/lib/auth';
import { initials, monthTitle } from '@/lib/format';
import { Backdrop, Glass } from './Glass';
import { Icon, type IconName } from './Icon';
import { C, R, S, T, type ACCENT } from './theme';
import { t } from '@/lib/i18n';

/* ----------------------------------------------------------------- accent */

type Accent = (typeof ACCENT)[keyof typeof ACCENT];
const AccentCtx = createContext<Accent | null>(null);

/** Lets a screen preview another role's colours (the login role picker). */
export function AccentScope({ accent, children }: { accent: Accent; children: ReactNode }) {
  return <AccentCtx.Provider value={accent}>{children}</AccentCtx.Provider>;
}

export function useAccent(): Accent {
  const scoped = useContext(AccentCtx);
  const { accent } = useAuth();
  return scoped ?? accent;
}

/* ---------------------------------------------------------------- haptics */

const native = Platform.OS !== 'web';
export const haptic = {
  tap: () => native && Haptics.selectionAsync().catch(() => {}),
  light: () => native && Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}),
  success: () => native && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}),
  warn: () => native && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {}),
};

/* ----------------------------------------------------------------- screen */

export function Screen({
  title,
  subtitle,
  right,
  children,
  refreshing,
  onRefresh,
  scroll = true,
  footer,
  back,
}: {
  /** Stack screens: a back button above the title. */
  back?: boolean;
  title?: string;
  subtitle?: string;
  right?: ReactNode;
  children: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  scroll?: boolean;
  footer?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const accent = useAccent();
  const header = title ? (
    <View style={{ gap: S.sm }}>
      {back ? (
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t('Orqaga')}
          style={({ pressed }) => [{ alignSelf: 'flex-start' }, pressed && { opacity: 0.6 }]}>
          <Glass radius={20} strong style={styles.backBtn}>
            <Icon name="chevronLeft" size={18} color={accent.deep} />
          </Glass>
        </Pressable>
      ) : null}
    <View style={styles.header}>
      <View style={{ flex: 1 }}>
        {subtitle ? <Text style={[T.sub, { marginBottom: 2, color: 'rgba(255,255,255,0.82)' }]}>{t(subtitle)}</Text> : null}
        <Text style={[T.hero, { color: '#fff' }]} accessibilityRole="header" numberOfLines={2}>
          {title ? t(title) : title}
        </Text>
      </View>
      {right}
    </View>
    </View>
  ) : null;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Backdrop accent={accent.tint} glow={accent.glow} />
      {scroll ? (
        <ScrollView
          contentInsetAdjustmentBehavior="never"
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            paddingTop: insets.top + S.md,
            paddingBottom: insets.bottom + (footer ? 120 : 110),
            paddingHorizontal: S.lg,
            gap: S.lg,
          }}
          refreshControl={
            onRefresh ? (
              <RefreshControl
                refreshing={!!refreshing}
                onRefresh={onRefresh}
                tintColor={accent.tint}
                colors={[accent.tint]}
                progressViewOffset={insets.top}
              />
            ) : undefined
          }>
          {header ? <Crown top={insets.top} back={!!back} subtitle={!!subtitle} /> : null}
          {header}
          {children}
        </ScrollView>
      ) : (
        <View style={{ flex: 1, paddingTop: insets.top + S.md }}>
          {header ? <Crown top={insets.top} back={!!back} subtitle={!!subtitle} /> : null}
          {header ? <View style={{ paddingHorizontal: S.lg, marginBottom: S.md }}>{header}</View> : null}
          {children}
        </View>
      )}
      {footer ? (
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, S.lg) }]}>{footer}</View>
      ) : null}
    </View>
  );
}

/**
 * The coloured crown behind a screen's title: the role's gradient, with soft light orbs.
 * It scrolls with the page; the first card overlaps its lower edge.
 */
function Crown({ top, back, subtitle }: { top: number; back: boolean; subtitle: boolean }) {
  const accent = useAccent();
  const OVERSCROLL = 600;
  const h = top + S.md + (back ? 48 : 0) + (subtitle ? 22 : 0) + 40 + 64;
  return (
    <View pointerEvents="none" style={[styles.crown, { top: -OVERSCROLL, height: h + OVERSCROLL }]}>
      <LinearGradient
        colors={[accent.deep, accent.tint, accent.glow]}
        locations={[0, 0.62, 1]}
        start={{ x: 0, y: 0.4 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={[styles.orb, { width: 240, height: 240, right: -70, bottom: -90, opacity: 0.14 }]} />
      <View style={[styles.orb, { width: 120, height: 120, left: -40, bottom: 30, opacity: 0.08 }]} />
      <View style={[styles.orb, { width: 56, height: 56, right: 110, bottom: 70, opacity: 0.1 }]} />
    </View>
  );
}

/* ---------------------------------------------------------------- section */

/** `onCrown`: the first thing on its screen, so the title lies on the coloured crown and is white. */
export function Section({ title, action, children, style, onCrown }: { title?: string; action?: ReactNode; children: ReactNode; style?: StyleProp<ViewStyle>; onCrown?: boolean }) {
  return (
    <View style={[{ gap: S.sm }, style]}>
      {title ? (
        <View style={styles.sectionHead}>
          <Text style={[T.title, onCrown && { color: '#fff' }]}>{t(title)}</Text>
          {action}
        </View>
      ) : null}
      {children}
    </View>
  );
}

/* -------------------------------------------------------------------- tap */

/** Pressable that gives under the finger: a quick, small scale with a spring back. */
export function Tap({ style, children, scaleTo = 0.97, onPressIn, onPressOut, ...rest }: PressableProps & { style?: StyleProp<ViewStyle>; scaleTo?: number; children: ReactNode }) {
  const s = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return (
    <Pressable
      {...rest}
      onPressIn={(e) => {
        s.set(withTiming(scaleTo, { duration: 90, easing: Easing.out(Easing.quad) }));
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        s.set(withSpring(1, { damping: 14, stiffness: 260 }));
        onPressOut?.(e);
      }}>
      <Animated.View style={[a, style]}>{children}</Animated.View>
    </Pressable>
  );
}

/* ----------------------------------------------------------------- button */

export function Button({
  label,
  onPress,
  icon,
  kind = 'primary',
  loading,
  disabled,
  style,
}: {
  label: string;
  onPress?: () => void;
  icon?: IconName;
  kind?: 'primary' | 'glass' | 'danger' | 'quiet';
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const accent = useAccent();
  const off = disabled || loading;
  const fg = kind === 'primary' ? accent.on : kind === 'danger' ? C.absent : accent.deep;
  const body = (
    <View style={styles.btnInner}>
      {loading ? <ActivityIndicator color={fg} /> : icon ? <Icon name={icon} size={18} color={fg} /> : null}
      <Text style={[styles.btnText, { color: fg }]}>{t(label)}</Text>
    </View>
  );
  return (
    <Tap
      onPress={() => {
        haptic.light();
        onPress?.();
      }}
      disabled={off}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      style={[{ opacity: disabled ? 0.45 : 1 }, style]}>
      {kind === 'primary' ? (
        <View style={[styles.btn, { backgroundColor: accent.tint, boxShadow: `0 10px 24px -10px ${accent.tint}` } as ViewStyle]}>{body}</View>
      ) : kind === 'quiet' ? (
        <View style={[styles.btn, { backgroundColor: 'transparent' }]}>{body}</View>
      ) : (
        <Glass radius={R.pill} strong style={styles.btnGlass}>
          {body}
        </Glass>
      )}
    </Tap>
  );
}

/** Round glass icon button, 44 pt. */
export function IconButton({ icon, onPress, label, badge }: { icon: IconName; onPress: () => void; label: string; badge?: number }) {
  const accent = useAccent();
  return (
    <Tap onPress={() => { haptic.tap(); onPress(); }} accessibilityRole="button" accessibilityLabel={t(label)} hitSlop={6}>
      <Glass radius={22} strong style={styles.iconBtn}>
        <Icon name={icon} size={20} color={accent.deep} />
      </Glass>
      {badge ? (
        <View style={[styles.badge, { backgroundColor: C.absent }]}>
          <Text style={styles.badgeText}>{badge > 99 ? '99+' : badge}</Text>
        </View>
      ) : null}
    </Tap>
  );
}

/* ----------------------------------------------------------------- avatar */

export function Avatar({ uri, person, size = 44, ring }: { uri?: string; person?: { first_name?: string; last_name?: string } | null; size?: number; ring?: boolean }) {
  const accent = useAccent();
  // Remembers which picture failed, so a new one is tried again.
  const [failed, setFailed] = useState<string>();
  const box = { width: size, height: size, borderRadius: size / 2 };
  return (
    <View style={[box, styles.avatar, { backgroundColor: accent.soft }, ring && { borderWidth: 2, borderColor: '#fff' }]}>
      {uri && failed !== uri ? (
        <Image source={{ uri }} style={box} contentFit="cover" onError={() => setFailed(uri)} transition={180} />
      ) : (
        <Text style={{ color: accent.deep, fontWeight: '700', fontSize: size * 0.36 }}>{initials(person)}</Text>
      )}
    </View>
  );
}

/* ------------------------------------------------------------------- pill */

const TONES = {
  present: { fg: C.present, bg: C.presentSoft },
  absent: { fg: C.absent, bg: C.absentSoft },
  warn: { fg: C.warn, bg: C.warnSoft },
  none: { fg: C.none, bg: C.noneSoft },
} as const;
export type Tone = keyof typeof TONES | 'accent';

export function Pill({ label, tone, icon, style }: { label: string; tone: Tone; icon?: IconName; style?: StyleProp<ViewStyle> }) {
  const accent = useAccent();
  const t = tone === 'accent' ? { fg: accent.deep, bg: accent.soft } : TONES[tone];
  return (
    <View style={[styles.pill, { backgroundColor: t.bg }, style]}>
      {icon ? <Icon name={icon} size={13} color={t.fg} weight="bold" /> : null}
      <Text style={[styles.pillText, { color: t.fg }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

/* -------------------------------------------------------------- segmented */

export function Segmented<K extends string>({ value, onChange, items }: { value: K; onChange: (k: K) => void; items: { key: K; label: string }[] }) {
  const accent = useAccent();
  const [w, setW] = useState(0);
  const idx = Math.max(0, items.findIndex((i) => i.key === value));
  const x = useSharedValue(0);
  const itemW = w / items.length;
  useEffect(() => {
    x.set(withSpring(idx * itemW, { damping: 20, stiffness: 240 }));
  }, [idx, itemW, x]);
  const ind = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <Glass radius={14} strong style={{ padding: 3 }}>
      <View style={{ flexDirection: 'row' }} onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)} accessibilityRole="tablist">
        {w > 0 ? <Animated.View style={[styles.segInd, { width: itemW }, ind]} /> : null}
        {items.map((it) => {
          const on = it.key === value;
          return (
            <Pressable
              key={it.key}
              style={styles.segItem}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              onPress={() => {
                if (!on) haptic.tap();
                onChange(it.key);
              }}>
              <Text style={[styles.segText, { color: on ? accent.deep : C.ink2, fontWeight: on ? '700' : '500' }]} numberOfLines={1}>
                {t(it.label)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </Glass>
  );
}

/* ---------------------------------------------------------- month switcher */

export function MonthSwitcher({ date, onChange }: { date: Date; onChange: (d: Date) => void }) {
  const accent = useAccent();
  const now = new Date();
  const atNow = date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
  const shift = (n: number) => {
    haptic.tap();
    onChange(new Date(date.getFullYear(), date.getMonth() + n, 1));
  };
  return (
    <Glass radius={R.md} strong style={styles.month}>
      <Pressable onPress={() => shift(-1)} hitSlop={10} accessibilityLabel={t('Oldingi oy')} style={styles.monthBtn}>
        <Icon name="chevronLeft" size={18} color={accent.deep} />
      </Pressable>
      <Text style={[T.head, { flex: 1, textAlign: 'center' }]}>{monthTitle(date)}</Text>
      <Pressable onPress={() => shift(1)} hitSlop={10} accessibilityLabel={t('Keyingi oy')} style={styles.monthBtn}>
        <Icon name="chevronRight" size={18} color={atNow ? C.none : accent.deep} />
      </Pressable>
    </Glass>
  );
}

/* --------------------------------------------------------- states & stats */

export function Empty({ icon, title, text }: { icon: IconName; title: string; text?: string }) {
  const accent = useAccent();
  return (
    <Glass style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: accent.soft }]}>
        <Icon name={icon} size={26} color={accent.tint} />
      </View>
      <Text style={[T.head, { textAlign: 'center' }]}>{t(title)}</Text>
      {text ? <Text style={[T.sub, { textAlign: 'center' }]}>{t(text)}</Text> : null}
    </Glass>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <Glass style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: C.absentSoft }]}>
        <Icon name="offline" size={24} color={C.absent} />
      </View>
      <Text style={[T.head, { textAlign: 'center' }]}>{t('Yuklab bo‘lmadi')}</Text>
      <Text style={[T.sub, { textAlign: 'center' }]}>{t(message)}</Text>
      <Button label={t('Qayta urinish')} icon="refresh" kind="glass" onPress={onRetry} style={{ marginTop: S.sm }} />
    </Glass>
  );
}

export function Skeleton({ h = 72, style }: { h?: number; style?: StyleProp<ViewStyle> }) {
  const o = useSharedValue(0.55);
  useEffect(() => {
    o.set(withRepeat(withTiming(1, { duration: 750, easing: Easing.inOut(Easing.quad) }), -1, true));
  }, [o]);
  const a = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View style={[{ height: h, borderRadius: R.lg, backgroundColor: 'rgba(255,255,255,0.7)' }, a, style]} />;
}

export function Loading() {
  return (
    <View style={{ gap: S.md }} accessibilityLabel={t('Yuklanmoqda')}>
      <Skeleton h={150} />
      <View style={{ flexDirection: 'row', gap: S.md }}>
        <Skeleton h={96} style={{ flex: 1 }} />
        <Skeleton h={96} style={{ flex: 1 }} />
      </View>
      <Skeleton h={68} />
      <Skeleton h={68} />
    </View>
  );
}

export function Stat({ label, value, suffix, tone, icon, style, hint }: { label: string; value: string | number; suffix?: string; tone?: string; icon?: IconName; style?: StyleProp<ViewStyle>; hint?: string }) {
  const accent = useAccent();
  const color = tone ?? accent.deep;
  // A long sum starts smaller; anything still too long shrinks to its line.
  const long = `${value}${suffix ?? ''}`.length > 9;
  return (
    <Glass style={[styles.stat, style]}>
      <View style={styles.statHead}>
        {icon ? <Icon name={icon} size={15} color={color} /> : null}
        <Text style={T.small} numberOfLines={1}>{t(label)}</Text>
      </View>
      <Text style={[T.num, { fontSize: long ? 23 : 28, lineHeight: 32, color }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
        {suffix ? <Text style={{ fontSize: long ? 13 : 15, fontWeight: '700' }}>{suffix}</Text> : null}
      </Text>
      {hint ? <Text style={T.tiny} numberOfLines={2}>{t(hint)}</Text> : null}
    </Glass>
  );
}

export function Row({
  left,
  title,
  subtitle,
  right,
  onPress,
  last,
  titleStyle,
  below,
}: {
  left?: ReactNode;
  title: string;
  subtitle?: string;
  /** Extra line under the subtitle (pills, chips). */
  below?: ReactNode;
  right?: ReactNode;
  onPress?: () => void;
  last?: boolean;
  titleStyle?: StyleProp<TextStyle>;
}) {
  const content = (
    <View style={[styles.row, !last && styles.rowLine]}>
      {left}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[T.head, titleStyle]} numberOfLines={1}>{t(title)}</Text>
        {subtitle ? <Text style={T.small} numberOfLines={2}>{t(subtitle)}</Text> : null}
        {below ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: S.xs, marginTop: S.xs }}>{below}</View> : null}
      </View>
      {right}
    </View>
  );
  if (!onPress) return content;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => pressed && { opacity: 0.6 }}>
      {content}
    </Pressable>
  );
}

export function IconTile({ icon, color, bg, size = 40 }: { icon: IconName; color: string; bg: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.32, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} size={size * 0.5} color={color} />
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'flex-end', gap: S.md, marginBottom: S.xs },
  crown: { position: 'absolute', left: 0, right: 0, borderBottomLeftRadius: 36, borderBottomRightRadius: 36, overflow: 'hidden' },
  orb: { position: 'absolute', borderRadius: 999, backgroundColor: '#fff' },
  backBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  footer: { position: 'absolute', left: S.lg, right: S.lg, bottom: 0 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2 },
  btn: { height: 52, borderRadius: R.pill, paddingHorizontal: S.xl, justifyContent: 'center' },
  btnGlass: { height: 52, paddingHorizontal: S.xl, justifyContent: 'center' },
  btnInner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: S.sm },
  btnText: { fontSize: 17, fontWeight: '700', letterSpacing: -0.2 },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -3, right: -3, minWidth: 19, height: 19, borderRadius: 10, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#fff' },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: '800', fontVariant: ['tabular-nums'] },
  avatar: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, height: 24, borderRadius: R.pill, alignSelf: 'flex-start', maxWidth: '100%' },
  pillText: { flexShrink: 1, fontSize: 12, fontWeight: '700' },
  segInd: { position: 'absolute', top: 0, bottom: 0, left: 0, borderRadius: 11, backgroundColor: '#fff', boxShadow: '0 2px 8px -2px rgba(26,35,80,0.25)' } as ViewStyle,
  segItem: { flex: 1, height: 36, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  segText: { fontSize: 14 },
  month: { flexDirection: 'row', alignItems: 'center', height: 50, paddingHorizontal: S.xs },
  monthBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  empty: { padding: S.xxl, alignItems: 'center', gap: S.sm },
  emptyIcon: { width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginBottom: S.xs },
  stat: { padding: S.lg, gap: 6 },
  statHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: S.md, minHeight: 56 },
  rowLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
});
