import type React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Dimensions, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { fileUrl, type MonthlyGrid } from '@/lib/api';
import { dayKey, dayLabel, todayKey, weekday } from '@/lib/format';
import { Glass } from '@/ui/Glass';
import { Avatar, haptic, useAccent } from '@/ui/kit';
import { C, S, T } from '@/ui/theme';
import { t } from '@/lib/i18n';

/**
 * The group's month as a table, like the web panel:
 * students down the left (pinned), lesson days across, one coloured mark per cell.
 */

export interface GridPerson {
  id: string | number;
  first_name?: string;
  last_name?: string;
  photo?: string | null;
}

/** Homework result of one lesson: a percent, null = set but not done, -1 = handed in and waiting, undefined = nothing set. */
export type HwValue = number | null | undefined;
export type JournalView = 'att' | 'hw';
/** Below this the homework percent turns red. */
export const HW_PASS = 80;

export type CellState = 'present' | 'excused' | 'absent' | 'empty' | 'future' | 'none';

export interface GridLesson {
  id: string;
  key: string;
  start: string | null;
}

export interface CellInfo {
  person: GridPerson;
  lesson: GridLesson;
  state: CellState;
  reason?: string;
}

/** Name column: wider than the day columns so the photo and name read clearly, still leaving days in view. */
const NAME_W = Math.round(Math.min(228, Math.max(180, Dimensions.get('window').width * 0.46)));
const COL_W = 46;
const PCT_W = 52;
const ROW_H = 60;
const HEAD_H = 62;
const DOT = 34;

export function lessonsOf(grid: MonthlyGrid | undefined): GridLesson[] {
  return (grid?.lessons ?? [])
    .map((l) => ({ id: String(l.id), key: dayKey(l.date), start: l.start_time }))
    .sort((a, b) => (a.key === b.key ? String(a.start).localeCompare(String(b.start)) : a.key.localeCompare(b.key)));
}

export function cellState(
  grid: MonthlyGrid | undefined,
  lesson: GridLesson,
  personId: string,
  joined?: string | null,
  left?: string | null,
): { state: CellState; reason?: string } {
  const marks = !grid || Array.isArray(grid.attendance) ? {} : grid.attendance;
  const rec = marks[lesson.id]?.[personId];
  if (rec) {
    if (rec.is_present) return { state: 'present' };
    return rec.reason ? { state: 'excused', reason: rec.reason } : { state: 'absent' };
  }
  const join = grid?.student_join_dates?.[personId] || (joined ? dayKey(joined) : '');
  if (join && lesson.key < join) return { state: 'none' };
  if (left && lesson.key >= dayKey(left)) return { state: 'none' };
  return lesson.key > todayKey() ? { state: 'future' } : { state: 'empty' };
}

export function AttendanceGrid({
  grid,
  people,
  meId,
  leftDates,
  onCell,
  onLesson,
  lessonStatus,
  meLabel = t('Siz'),
  view = 'att',
  hw,
  hwAvg,
  units,
}: {
  grid: MonthlyGrid | undefined;
  people: GridPerson[];
  /** The signed-in learner: pinned first and highlighted. */
  meId?: string | number;
  /** Per person: the day they left the group (cells after it stay blank). */
  leftDates?: Record<string, string | null | undefined>;
  /** Teacher: tap a cell to mark it. Without it, a tap shows the mark's detail. */
  onCell?: (cell: CellInfo) => void;
  /** Teacher: tap a day's header to mark the whole lesson. */
  onLesson?: (lesson: GridLesson) => void;
  lessonStatus?: Record<string, 'marked' | 'partial' | 'unmarked'>;
  /** Shown under the highlighted person's name instead of the surname. */
  meLabel?: string | null;
  /** 'hw' swaps each tick for that lesson's homework percent (same days, same rows). */
  view?: JournalView;
  /** person id → lesson id → homework result. */
  hw?: Record<string, Record<string, HwValue>>;
  /** person id → homework average for the month (the last column in 'hw'). */
  hwAvg?: Record<string, number | null | undefined>;
  /** lesson id → unit code ("4.1"), shown under the day. */
  units?: Record<string, string>;
}) {
  const headH = units && Object.keys(units).length ? HEAD_H + 16 : HEAD_H;
  const accent = useAccent();
  const lessons = useMemo(() => lessonsOf(grid), [grid]);
  const today = todayKey();
  const [picked, setPicked] = useState<CellInfo | null>(null);
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const rows = useMemo(() => {
    const me = meId === undefined ? null : String(meId);
    const sorted = [...people].sort((a, b) => {
      if (me && String(a.id) === me) return -1;
      if (me && String(b.id) === me) return 1;
      return `${a.first_name} ${a.last_name}`.localeCompare(`${b.first_name} ${b.last_name}`);
    });
    return sorted.map((p) => {
      const pid = String(p.id);
      const cells = lessons.map((l) => cellState(grid, l, pid, null, leftDates?.[pid]));
      const present = cells.filter((c) => c.state === 'present').length;
      const counted = cells.filter((c) => c.state === 'present' || c.state === 'absent' || c.state === 'excused').length;
      const pct = counted ? Math.round((present / counted) * 100) : null;
      return { p, pid, cells, pct, hwPct: hwAvg?.[pid] ?? null };
    });
  }, [people, lessons, grid, meId, leftDates, hwAvg]);
  const hwMode = view === 'hw';

  // Open on today's column (or the last lesson of a past month). Homework opens on the latest lesson
  // that has a result, so the percents are in view instead of the empty days ahead.
  const focusIndex = useMemo(() => {
    if (!lessons.length) return 0;
    if (hwMode && hw) {
      for (let j = lessons.length - 1; j >= 0; j--) {
        const id = lessons[j].id;
        if (Object.values(hw).some((m) => m?.[id] !== undefined)) return Math.max(0, j - 1);
      }
    }
    const i = lessons.findIndex((l) => l.key >= today);
    return i === -1 ? lessons.length - 1 : i;
  }, [lessons, today, hwMode, hw]);
  useEffect(() => {
    scroller.current?.scrollTo({ x: Math.max(0, (focusIndex - 1) * COL_W), animated: true });
  }, [focusIndex]);

  if (!lessons.length) return null;

  const tapCell = (info: CellInfo) => {
    haptic.tap();
    if (onCell && info.state !== 'none' && info.state !== 'future') {
      onCell(info);
      return;
    }
    setPicked((cur) => (cur && cur.person.id === info.person.id && cur.lesson.id === info.lesson.id ? null : info));
  };

  return (
    <View style={{ gap: S.md }}>
      <Glass strong radius={24} style={styles.card}>
        <View style={{ flexDirection: 'row' }}>
          {/* pinned names */}
          <View style={[styles.names, { width: NAME_W }]}>
            <View style={[styles.headCell, { height: headH, alignItems: 'flex-start', paddingLeft: S.md }]}>
              <Text style={T.tiny}>{t('O‘QUVCHI')}</Text>
              <Text style={[T.small, { color: C.ink }]}>{t('{n} ta', { n: people.length })}</Text>
            </View>
            {rows.map((r, i) => {
              const mine = meId !== undefined && r.pid === String(meId);
              return (
                <View key={r.pid} style={[styles.nameCell, i % 2 === 1 && styles.zebra, mine && { backgroundColor: accent.soft }]}>
                  <Text style={styles.rank}>{i + 1}</Text>
                  <Avatar uri={fileUrl(r.p.photo, 'students')} person={r.p} size={40} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={[styles.name, mine && { color: accent.deep }]} numberOfLines={1}>
                      {r.p.first_name}
                    </Text>
                    <Text style={styles.surname} numberOfLines={1}>
                      {mine && meLabel ? meLabel : r.p.last_name}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>

          {/* days */}
          <ScrollView
            ref={scroller}
            horizontal
            showsHorizontalScrollIndicator={false}
            onContentSizeChange={() => {
              scroller.current?.scrollTo({ x: Math.max(0, (focusIndex - 1) * COL_W), animated: false });
            }}
            style={{ flex: 1 }}>
            <View>
              <View style={{ flexDirection: 'row', height: headH }}>
                {lessons.map((l) => {
                  const isToday = l.key === today;
                  const st = lessonStatus?.[l.id];
                  const head = (
                    <View style={[styles.headCell, { width: COL_W, height: headH }]}>
                      <View style={[styles.dayChip, isToday && { backgroundColor: accent.tint }]}>
                        <Text style={[styles.dayNum, l.key > today && { color: C.ink3 }, isToday && { color: '#fff' }]}>
                          {Number(l.key.slice(8, 10))}
                        </Text>
                        <Text style={[styles.dayName, isToday && { color: 'rgba(255,255,255,0.85)' }]}>{weekday(l.key, true)}</Text>
                      </View>
                      {units && Object.keys(units).length ? (
                        <Text style={styles.unitCode} numberOfLines={1}>{units[l.id] || ' '}</Text>
                      ) : null}
                      {st ? (
                        <View
                          style={[
                            styles.statusDot,
                            { backgroundColor: st === 'marked' ? C.present : st === 'partial' ? C.warn : 'transparent' },
                          ]}
                        />
                      ) : null}
                    </View>
                  );
                  return onLesson && l.key <= today ? (
                    <Pressable
                      key={l.id}
                      onPress={() => {
                        haptic.tap();
                        onLesson(l);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`${dayLabel(l.key)}, davomat belgilash`}>
                      {head}
                    </Pressable>
                  ) : (
                    <View key={l.id}>{head}</View>
                  );
                })}
                <View style={[styles.headCell, { width: PCT_W, height: headH }]}>
                  <Text style={T.tiny}>{hwMode ? t('Uy ishi') : '%'}</Text>
                </View>
              </View>

              {rows.map((r, i) => {
                const mine = meId !== undefined && r.pid === String(meId);
                return (
                  <View key={r.pid} style={[styles.row, i % 2 === 1 && styles.zebra, mine && { backgroundColor: accent.soft }]}>
                    {r.cells.map((c, j) => {
                      const lesson = lessons[j];
                      const on = picked && picked.person.id === r.p.id && picked.lesson.id === lesson.id;
                      return (
                        <Pressable
                          key={lesson.id}
                          onPress={() => tapCell({ person: r.p, lesson, state: c.state, reason: c.reason })}
                          disabled={c.state === 'none'}
                          style={[styles.cell, lesson.key === today && { backgroundColor: `${accent.tint}0D` }]}
                          accessibilityLabel={`${r.p.first_name} ${r.p.last_name}, ${dayLabel(lesson.key)}: ${t(STATE_LABEL[c.state])}`}>
                          {hwMode ? (
                            <HwMark v={c.state === 'none' ? undefined : hw?.[r.pid]?.[lesson.id]} future={c.state === 'future' || c.state === 'none'} />
                          ) : (
                            <Mark state={c.state} ring={!!on} accent={accent.tint} editable={!!onCell} />
                          )}
                        </Pressable>
                      );
                    })}
                    <View style={[styles.cell, { width: PCT_W }]}>
                      {hwMode ? (
                        <Text style={[styles.pct, { color: r.hwPct === null ? C.ink3 : r.hwPct >= HW_PASS ? C.present : C.absent }]}>
                          {r.hwPct === null ? '—' : `${r.hwPct}`}
                        </Text>
                      ) : (
                        <Text
                          style={[
                            styles.pct,
                            { color: r.pct === null ? C.ink3 : r.pct >= 80 ? C.present : r.pct >= 50 ? C.warn : C.absent },
                          ]}>
                          {r.pct === null ? '—' : `${r.pct}`}
                        </Text>
                      )}
                    </View>
                  </View>
                );
              })}
            </View>
          </ScrollView>
        </View>
      </Glass>

      {picked && !hwMode ? (
        <Glass radius={18} style={styles.detail}>
          <Mark state={picked.state} accent={accent.tint} />
          <Text style={[T.small, { flex: 1, color: C.ink }]}>
            <Text style={{ fontWeight: '700' }}>{`${picked.person.first_name} ${picked.person.last_name ?? ''}`.trim()}</Text>
            {` · ${dayLabel(picked.lesson.key)}: ${t(STATE_LABEL[picked.state])}`}
            {picked.reason ? ` — ${picked.reason}` : ''}
          </Text>
        </Glass>
      ) : null}

      {hwMode ? <HwLegend /> : <Legend />}
    </View>
  );
}

const STATE_LABEL: Record<CellState, string> = {
  present: 'Keldi',
  excused: 'Sababli kelmadi',
  absent: 'Kelmadi',
  empty: 'Belgilanmagan',
  future: 'Dars hali bo‘lmagan',
  none: 'Guruhda emas edi',
};

const TONE: Record<'present' | 'excused' | 'absent', string> = {
  present: C.present,
  excused: C.warn,
  absent: C.absent,
};

/** One mark: drawn tick or cross on a coloured disc (no font glyphs, no per-cell icon views). */
export function Mark({ state, ring, accent, editable, size = DOT }: { state: CellState; ring?: boolean; accent: string; editable?: boolean; size?: number }) {
  const ringStyle = ring ? { borderWidth: 2, borderColor: accent } : null;
  if (state === 'present' || state === 'excused' || state === 'absent') {
    return (
      <View style={[styles.disc, { width: size, height: size, borderRadius: size / 2, backgroundColor: TONE[state] }, ringStyle]}>
        {state === 'present' ? <Tick size={size} /> : <Cross size={size} />}
      </View>
    );
  }
  if (state === 'empty') {
    return (
      <View style={[styles.disc, styles.empty, { width: size, height: size, borderRadius: size / 2 }, editable && { borderColor: accent }, ringStyle]}>
        {editable ? <Plus color={accent} /> : <View style={styles.dash} />}
      </View>
    );
  }
  if (state === 'future') return <View style={styles.future} />;
  return null;
}

/**
 * One homework result, drawn exactly like an attendance mark: the same solid disc, with the percent
 * in white where the tick would be. Green from 80, red below (0 when it was not done), blue "?" while it waits.
 */
export function HwMark({ v, future, size = DOT }: { v: HwValue; future?: boolean; size?: number }) {
  if (v === undefined) return future ? <View style={styles.future} /> : <View style={styles.dash} />;
  const n = v === null ? 0 : Math.round(v);
  const label = v === -1 ? '?' : String(n);
  const bg = v === -1 ? '#2F7FD6' : n >= HW_PASS ? C.present : C.absent;
  return (
    <View style={[styles.disc, { width: size, height: size, borderRadius: size / 2, backgroundColor: bg }]}>
      <Text
        style={[styles.hwText, { fontSize: Math.round(size * (label.length > 2 ? 0.4 : 0.46)) }]}
        numberOfLines={1}
        allowFontScaling={false}>
        {label}
      </Text>
    </View>
  );
}

/** The ✓ / % switch in the journal's corner: ticks for attendance, numbers for homework. */
export function JournalSwitch({ value, onChange }: { value: JournalView; onChange: (v: JournalView) => void }) {
  const items: { key: JournalView; label: string; a11y: string }[] = [
    { key: 'hw', label: '%', a11y: t('Uy ishi foizi') },
    { key: 'att', label: '✓', a11y: t('Davomat') },
  ];
  return (
    <View style={styles.switch} accessibilityRole="tablist">
      {items.map((it) => {
        const on = value === it.key;
        return (
          <Pressable
            key={it.key}
            onPress={() => {
              if (on) return;
              haptic.tap();
              onChange(it.key);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={it.a11y}
            hitSlop={4}
            style={[styles.switchKnob, on && { backgroundColor: it.key === 'att' ? C.present : C.ink }]}>
            <Text style={[styles.switchText, { color: on ? '#fff' : C.ink3 }]}>{it.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function HwLegend() {
  return (
    <View style={styles.legend}>
      <View style={styles.legendItem}>
        <HwMark v={90} size={22} />
        <Text style={T.small}>{t('{n}% va undan yuqori', { n: HW_PASS })}</Text>
      </View>
      <View style={styles.legendItem}>
        <HwMark v={50} size={22} />
        <Text style={T.small}>{t('{n}% dan past', { n: HW_PASS })}</Text>
      </View>
      <View style={styles.legendItem}>
        <HwMark v={-1} size={22} />
        <Text style={T.small}>{t('tekshirilmoqda')}</Text>
      </View>
    </View>
  );
}

function Tick({ size }: { size: number }) {
  const w = size * 0.42;
  return (
    <View
      style={{
        width: w,
        height: w * 0.55,
        borderLeftWidth: 2.6,
        borderBottomWidth: 2.6,
        borderColor: '#fff',
        transform: [{ translateY: -size * 0.04 }, { rotate: '-45deg' }],
      }}
    />
  );
}

function Cross({ size }: { size: number }) {
  const len = size * 0.44;
  const bar = { position: 'absolute' as const, width: len, height: 2.6, borderRadius: 2, backgroundColor: '#fff' };
  return (
    <View style={{ width: len, height: len, alignItems: 'center', justifyContent: 'center' }}>
      <View style={[bar, { transform: [{ rotate: '45deg' }] }]} />
      <View style={[bar, { transform: [{ rotate: '-45deg' }] }]} />
    </View>
  );
}

function Plus({ color }: { color: string }) {
  const bar = { position: 'absolute' as const, width: 10, height: 2, borderRadius: 1, backgroundColor: color };
  return (
    <View style={{ width: 10, height: 10, alignItems: 'center', justifyContent: 'center' }}>
      <View style={bar} />
      <View style={[bar, { transform: [{ rotate: '90deg' }] }]} />
    </View>
  );
}

function Legend() {
  const accent = useAccent();
  const items: { state: CellState; label: string }[] = [
    { state: 'present', label: t('Keldi') },
    { state: 'excused', label: t('Sababli') },
    { state: 'absent', label: t('Kelmadi') },
    { state: 'empty', label: t('Belgilanmagan') },
  ];
  return (
    <View style={styles.legend}>
      {items.map((it) => (
        <View key={it.state} style={styles.legendItem}>
          <Mark state={it.state} accent={accent.tint} size={18} />
          <Text style={T.small}>{t(it.label)}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { overflow: 'hidden', padding: 0 },
  names: { borderRightWidth: StyleSheet.hairlineWidth * 2, borderRightColor: C.line, backgroundColor: 'rgba(255,255,255,0.55)' },
  headCell: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderBottomWidth: StyleSheet.hairlineWidth * 2,
    borderBottomColor: C.line,
  },
  dayChip: { width: 38, paddingVertical: 4, borderRadius: 12, alignItems: 'center' },
  dayNum: { fontSize: 16, lineHeight: 19, fontWeight: '800', color: C.ink, fontVariant: ['tabular-nums'] },
  dayName: { fontSize: 10, lineHeight: 12, fontWeight: '600', color: C.ink3 },
  statusDot: { width: 5, height: 5, borderRadius: 3 },
  nameCell: { height: ROW_H, flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 6, paddingRight: S.sm },
  zebra: { backgroundColor: 'rgba(14,21,48,0.025)' },
  rank: { width: 18, textAlign: 'right', fontSize: 11, fontWeight: '700', color: C.ink3, fontVariant: ['tabular-nums'] },
  name: { fontSize: 15, lineHeight: 19, fontWeight: '700', color: C.ink },
  surname: { fontSize: 12.5, lineHeight: 16, color: C.ink3 },
  row: { flexDirection: 'row', height: ROW_H },
  cell: { width: COL_W, height: ROW_H, alignItems: 'center', justifyContent: 'center' },
  disc: { alignItems: 'center', justifyContent: 'center' },
  empty: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'rgba(14,21,48,0.18)', backgroundColor: 'rgba(255,255,255,0.6)' },
  dash: { width: 8, height: 2, borderRadius: 1, backgroundColor: 'rgba(14,21,48,0.25)' },
  future: { width: 8, height: 8, borderRadius: 4, backgroundColor: 'rgba(14,21,48,0.12)' },
  pct: { fontSize: 13, fontWeight: '800', fontVariant: ['tabular-nums'] },
  unitCode: { fontSize: 10, lineHeight: 12, fontWeight: '700', color: C.ink2, maxWidth: COL_W - 4 },
  hwText: { color: '#fff', fontWeight: '800', letterSpacing: -0.4, fontVariant: ['tabular-nums'] },
  switch: { flexDirection: 'row', gap: 2, padding: 3, borderRadius: 20, backgroundColor: 'rgba(14,21,48,0.06)' },
  switchKnob: { width: 34, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  switchText: { fontSize: 14, fontWeight: '800' },
  detail: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingHorizontal: S.lg, paddingVertical: S.md },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: S.lg, paddingHorizontal: S.xs },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
