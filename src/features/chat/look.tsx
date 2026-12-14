import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

/** Sender name colours, Telegram-style: stable per person, readable on white. */
const NAME_COLORS = ['#E0533D', '#D97706', '#7C4DFF', '#0EA597', '#2F5BFF', '#C2408A', '#1F9D55', '#B45309'];

/** Group avatar gradients. */
const GROUP_FILLS: [string, string][] = [
  ['#6A8BFF', '#2F5BFF'],
  ['#A98BFF', '#7C4DFF'],
  ['#4FD6C6', '#0EA597'],
  ['#FFB36B', '#F2711C'],
  ['#FF8FB0', '#E0457B'],
  ['#7ED957', '#2E9E3F'],
];

const hash = (s: string) => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
};

export const nameColor = (key: string) => NAME_COLORS[hash(key) % NAME_COLORS.length];

export function initialsOf(name: string): string {
  const parts = name.replace(/[()]/g, ' ').split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts[0][0] + (parts[1]?.[0] ?? '')).toUpperCase();
}

/** The group's photo (or the center's logo); coloured initials while it loads or when there is none. */
export function GroupAvatar({ id, name, size = 52, uri }: { id: number | string; name: string; size?: number; uri?: string }) {
  const [a, b] = GROUP_FILLS[hash(String(id)) % GROUP_FILLS.length];
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const failed = !!uri && failedUri === uri;
  const round = { width: size, height: size, borderRadius: size / 2 };
  return (
    <View style={[round, { overflow: 'hidden' }]}>
      <LinearGradient colors={[a, b]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[round, { alignItems: 'center', justifyContent: 'center' }]}>
        <Text style={{ color: '#fff', fontWeight: '800', fontSize: size * 0.36, letterSpacing: -0.3 }}>{initialsOf(name)}</Text>
      </LinearGradient>
      {uri && !failed ? (
        <Image source={{ uri }} style={[StyleSheet.absoluteFill, { backgroundColor: '#fff' }]} contentFit="cover" transition={150} onError={() => setFailedUri(uri)} />
      ) : null}
    </View>
  );
}

export function PersonAvatar({ name, uri, size = 32 }: { name: string; uri?: string; size?: number }) {
  const color = nameColor(name);
  return (
    <View style={[styles.person, { width: size, height: size, borderRadius: size / 2, backgroundColor: color }]}>
      <Text style={{ color: '#fff', fontWeight: '800', fontSize: size * 0.38 }}>{initialsOf(name)}</Text>
      {uri ? (
        <Image
          source={{ uri }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={120}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  person: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});

/* -------------------------------------------------------------- wallpaper */

/** Soft pastel fields per app, like Telegram's default chat backgrounds. */
const WALLS: Record<string, { colors: [string, string, string, string]; ink: string }> = {
  student: { colors: ['#A9C2FF', '#CFDDFF', '#BFE0F5', '#D9D2FF'], ink: '#1F3FB8' },
  teacher: { colors: ['#C9B6FF', '#E4DAFF', '#C7CFFF', '#F0D4F2'], ink: '#4B2AB8' },
  parent: { colors: ['#9FE3D6', '#D2F2EA', '#BDE3F2', '#D8F0C9'], ink: '#0B6E63' },
};

const TILE = 360;
const DOODLES = require('@/assets/chat/doodles.png');

/** A pastel gradient with a tiled doodle pattern on top, filling its parent. */
export function Wallpaper({ role }: { role: string }) {
  const wall = WALLS[role] ?? WALLS.student;
  const [size, setSize] = useState({ w: 0, h: 0 });
  const cols = Math.ceil(size.w / TILE) || 0;
  const rows = Math.ceil(size.h / TILE) || 0;
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}
      onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      <LinearGradient colors={wall.colors} locations={[0, 0.38, 0.7, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, { opacity: 0.13 }]}>
        {Array.from({ length: rows }).flatMap((_, r) =>
          Array.from({ length: cols }).map((__, c) => (
            <Image
              key={`${r}-${c}`}
              source={DOODLES}
              tintColor={wall.ink}
              style={{ position: 'absolute', left: c * TILE, top: r * TILE, width: TILE, height: TILE }}
              contentFit="fill"
            />
          )),
        )}
      </View>
    </View>
  );
}
