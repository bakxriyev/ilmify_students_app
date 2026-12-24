import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { DayMark } from '@/features/learner/logic';
import { dayLabel, timeRange, todayKey } from '@/lib/format';
import { t } from '@/lib/i18n';
import { Glass } from '@/ui/Glass';
import { haptic, useAccent } from '@/ui/kit';
import { C, S, T } from '@/ui/theme';

/**
 * One learner's month as a calendar: the whole month fits the phone without sideways scrolling.
 * Lesson days are coloured by the mark, other days stay quiet; a tap tells the day's details.
 */
const WEEK = ['Du', 'Se', 'Cho', 'Pa', 'Ju', 'Sha', 'Ya'];

type Look = { bg: string; fg: string; border?: string };
const LOOK: Record<'present' | 'absent' | 'excused' | 'unmarked' | 'upcoming', Look> = {
  present: { bg: C.present, fg: '#fff' },
  absent: { bg: C.absent, fg: '#fff' },
  excused: { bg: '#F0A21A', fg: '#2B1B00' },
  unmarked: { bg: '#fff', fg: C.ink2, border: 'rgba(14,21,48,0.22)' },
  upcoming: { bg: 'rgba(14,21,48,0.055)', fg: C.ink2 },
};
const WORD = { present: 'Keldi', absent: 'Kelmadi', excused: 'Sababli kelmadi', unmarked: 'Belgilanmagan', upcoming: 'Dars hali bo‘lmagan' } as const;

const lookOf = (m: DayMark) => (m.mark === 'absent' && m.reason ? 'excused' : m.mark);

export function MonthCalendar({ month, marks }: { month: Date; marks: DayMark[] }) {
  const accent = useAccent();
  const [picked, setPicked] = useState<string | null>(null);
  const y = month.getFullYear();
  const m = month.getMonth();
  const days = new Date(y, m + 1, 0).getDate();
  const lead = (new Date(y, m, 1).getDay() + 6) % 7;
  const pad = (n: number) => String(n).padStart(2, '0');
  const today = todayKey();
  // Two lessons on one day: a missed one decides the colour.
  const byDay = new Map<string, DayMark[]>();
  for (const x of marks) byDay.set(x.key, [...(byDay.get(x.key) ?? []), x]);
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => `${y}-${pad(m + 1)}-${pad(i + 1)}`)];
  while (cells.length % 7) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
  const shown = picked ? byDay.get(picked) : undefined;
  const seen = new Set(marks.map(lookOf));

  return (
    <Glass strong radius={24} style={styles.card}>
      <View style={styles.week}>
        {WEEK.map((d) => (
          <Text key={d} style={styles.dow} maxFontSizeMultiplier={1.1}>{t(d)}</Text>
        ))}
      </View>
      {weeks.map((w, i) => (
        <View key={i} style={styles.week}>
          {w.map((k, j) => {
            if (!k) return <View key={`e${j}`} style={styles.cell} />;
            const list = byDay.get(k);
            const n = Number(k.slice(8));
            const isToday = k === today;
            if (!list)
              return (
                <View key={k} style={styles.cell}>
                  <View style={[styles.day, isToday && { borderWidth: 2, borderColor: accent.tint }]}>
                    <Text style={[styles.off, isToday && { color: accent.deep, fontWeight: '800' }]} maxFontSizeMultiplier={1.1}>{n}</Text>
                  </View>
                </View>
              );
            const look = lookOf(list.find((x) => x.mark === 'absent') ?? list[0]);
            const l = LOOK[look];
            return (
              <Pressable
                key={k}
                style={styles.cell}
                onPress={() => {
                  haptic.tap();
                  setPicked((p) => (p === k ? null : k));
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: picked === k }}
                accessibilityLabel={`${dayLabel(k)}: ${t(WORD[look])}`}>
                <View
                  style={[
                    styles.day,
                    { backgroundColor: l.bg },
                    l.border ? { borderWidth: 1.5, borderColor: l.border, borderStyle: 'dashed' } : null,
                    (isToday || picked === k) && { borderWidth: 2.5, borderStyle: 'solid', borderColor: picked === k ? C.ink : accent.tint },
                  ]}>
                  <Text style={[styles.num, { color: l.fg }]} maxFontSizeMultiplier={1.1}>{n}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}

      {shown ? (
        <View style={styles.detail}>
          {shown.map((x) => (
            <View key={x.lessonId} style={styles.detailRow}>
              <View style={[styles.dot, { backgroundColor: LOOK[lookOf(x)].bg === '#fff' ? C.none : LOOK[lookOf(x)].bg }]} />
              <Text style={[T.small, { flex: 1, color: C.ink }]}>
                <Text style={{ fontWeight: '700' }}>{dayLabel(x.key)}</Text>
                {`${x.start ? `, ${timeRange(x.start, x.end)}` : ''}: ${t(WORD[lookOf(x)])}${x.reason ? ` (${x.reason})` : ''}`}
              </Text>
            </View>
          ))}
        </View>
      ) : (
        <View style={styles.legend}>
          {(['present', 'absent', 'excused', 'unmarked', 'upcoming'] as const)
            .filter((k) => seen.has(k))
            .map((k) => (
              <View key={k} style={styles.legendItem}>
                <View style={[styles.dot, { backgroundColor: LOOK[k].bg }, LOOK[k].border ? { borderWidth: 1.5, borderColor: LOOK[k].border } : null]} />
                <Text style={T.small}>{t(k === 'upcoming' ? 'Kutilayotgan dars' : WORD[k])}</Text>
              </View>
            ))}
        </View>
      )}
    </Glass>
  );
}

const styles = StyleSheet.create({
  card: { padding: S.md, paddingTop: S.lg, gap: 4 },
  week: { flexDirection: 'row' },
  dow: { flex: 1, textAlign: 'center', fontSize: 12, lineHeight: 16, fontWeight: '600', color: C.ink3, marginBottom: 2 },
  cell: { flex: 1, height: 46, alignItems: 'center', justifyContent: 'center' },
  day: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  num: { fontSize: 16, fontWeight: '800', fontVariant: ['tabular-nums'] },
  off: { fontSize: 15, fontWeight: '500', color: C.ink3, fontVariant: ['tabular-nums'] },
  detail: { gap: 6, marginTop: S.sm, padding: S.md, borderRadius: 16, backgroundColor: 'rgba(14,21,48,0.045)' },
  detailRow: { flexDirection: 'row', alignItems: 'center', gap: S.sm },
  dot: { width: 12, height: 12, borderRadius: 5 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: S.lg, rowGap: 6, paddingHorizontal: S.sm, paddingTop: S.sm, paddingBottom: 2 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
