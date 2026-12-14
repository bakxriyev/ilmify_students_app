import { Platform } from 'react-native';
import type { Role } from '@/lib/config';

/**
 * Ilmify mobile — light liquid glass.
 * The brand blue comes from the Ilmify logo; each app keeps its own accent so
 * a phone with two Ilmify apps never confuses them.
 */
export const ACCENT: Record<Role, { tint: string; deep: string; soft: string; glow: string; on: string }> = {
  student: { tint: '#2F5BFF', deep: '#1B33C9', soft: '#E6ECFF', glow: '#7FA0FF', on: '#FFFFFF' },
  teacher: { tint: '#7C4DFF', deep: '#4B23C4', soft: '#EFE8FF', glow: '#B79CFF', on: '#FFFFFF' },
  parent: { tint: '#0EA597', deep: '#06756F', soft: '#DDF6F2', glow: '#6FE0D2', on: '#FFFFFF' },
};

export const C = {
  bg: '#EEF2FB',
  ink: '#0E1530',
  ink2: '#4A5272',
  ink3: '#69708C',
  line: 'rgba(14,21,48,0.08)',
  glass: 'rgba(255,255,255,0.62)',
  glassStrong: 'rgba(255,255,255,0.82)',
  glassEdge: 'rgba(255,255,255,0.9)',
  present: '#14A06A',
  presentSoft: '#DDF5EA',
  absent: '#E5384F',
  absentSoft: '#FDE3E7',
  warn: '#D98A00',
  warnSoft: '#FFF1D6',
  none: '#8A90A8',
  noneSoft: '#ECEEF5',
} as const;

export const R = { sm: 12, md: 18, lg: 24, xl: 30, pill: 999 } as const;
export const S = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28, x3: 36 } as const;

const rounded = Platform.select({ ios: 'ui-rounded', default: undefined });

/** System font (SF / Roboto); rounded SF for big numerals on iOS. */
export const T = {
  hero: { fontSize: 34, lineHeight: 40, fontWeight: '800' as const, letterSpacing: -0.8, color: C.ink },
  title: { fontSize: 22, lineHeight: 28, fontWeight: '700' as const, letterSpacing: -0.4, color: C.ink },
  head: { fontSize: 17, lineHeight: 22, fontWeight: '600' as const, letterSpacing: -0.2, color: C.ink },
  body: { fontSize: 16, lineHeight: 22, fontWeight: '400' as const, color: C.ink },
  sub: { fontSize: 15, lineHeight: 20, fontWeight: '400' as const, color: C.ink2 },
  small: { fontSize: 13, lineHeight: 18, fontWeight: '500' as const, color: C.ink3 },
  tiny: { fontSize: 11, lineHeight: 14, fontWeight: '600' as const, color: C.ink3, letterSpacing: 0.2 },
  num: {
    fontFamily: rounded,
    fontVariant: ['tabular-nums'] as ('tabular-nums')[],
    fontWeight: '800' as const,
    color: C.ink,
    letterSpacing: -0.5,
  },
};

export const shadow = Platform.select({
  ios: { shadowColor: '#1A2350', shadowOpacity: 0.1, shadowRadius: 18, shadowOffset: { width: 0, height: 8 } },
  android: { elevation: 3, shadowColor: '#1A2350' },
  default: { boxShadow: '0 10px 30px -12px rgba(26,35,80,0.22)' } as object,
});
