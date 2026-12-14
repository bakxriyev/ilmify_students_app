import { api, type Group, type Lesson } from '@/lib/api';
import { dayKey, todayKey } from '@/lib/format';

export interface TGroup extends Group {
  role: 'main' | 'support';
  /** Students currently in the group (the backend's student_count also counts those who left). */
  studentIds: string[];
}

export async function loadGroups(teacherId: string | number): Promise<TGroup[]> {
  const r = await api.teacherGroups(teacherId);
  const seen = new Set<string>();
  const out: TGroup[] = [];
  for (const g of r.main_groups ?? []) {
    if (seen.has(String(g.id))) continue;
    seen.add(String(g.id));
    out.push({ ...g, role: 'main', studentIds: [] });
  }
  for (const g of r.support_groups ?? []) {
    if (seen.has(String(g.id))) continue;
    seen.add(String(g.id));
    out.push({ ...g, role: 'support', studentIds: [] });
  }
  const open = out.filter((g) => !g.closed_at);
  const rosters = await Promise.all(open.map((g) => api.groupStudents(g.id).catch(() => null)));
  return open.map((g, i) => {
    const list = rosters[i];
    return list ? { ...g, student_count: list.length, studentIds: list.map((s) => String(s.id)) } : g;
  });
}

/** Distinct students across groups (one child in two groups counts once). */
export function distinctStudents(groups: TGroup[]): number {
  if (groups.some((g) => g.studentIds.length === 0 && (g.student_count ?? 0) > 0)) {
    return groups.reduce((s, g) => s + (g.student_count ?? 0), 0);
  }
  return new Set(groups.flatMap((g) => g.studentIds)).size;
}

export const lessonStart = (l: Lesson) => (l.start_time ?? l.time ?? '').slice(0, 5);

export function lessonsOn(g: Group, k: string): Lesson[] {
  return (g.lessons ?? []).filter((l) => dayKey(l.date) === k).sort((a, b) => lessonStart(a).localeCompare(lessonStart(b)));
}

/** Most common start time of a group's lessons, for the schedule line. */
export function usualTime(g: Group): string {
  const count = new Map<string, number>();
  for (const l of g.lessons ?? []) {
    const t = lessonStart(l);
    if (t) count.set(t, (count.get(t) ?? 0) + 1);
  }
  let best = '';
  let n = 0;
  for (const [t, c] of count) if (c > n) [best, n] = [t, c];
  return best;
}

/** Next day (after today) when this teacher has any lesson. */
export function nextLessonDay(groups: Group[]): string | null {
  const t = todayKey();
  let best: string | null = null;
  for (const g of groups) for (const l of g.lessons ?? []) {
    const k = dayKey(l.date);
    if (k > t && (!best || k < best)) best = k;
  }
  return best;
}

export const STATUS = {
  marked: { label: 'Belgilangan', tone: 'present' as const, icon: 'checkCircle' as const },
  partial: { label: 'Qisman', tone: 'warn' as const, icon: 'pending' as const },
  unmarked: { label: 'Belgilanmagan', tone: 'none' as const, icon: 'pending' as const },
};
