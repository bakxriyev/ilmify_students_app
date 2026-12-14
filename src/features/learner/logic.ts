import type { GroupStudentLink, Lesson, MonthlyGrid, Student } from '@/lib/api';
import { dayKey, todayKey } from '@/lib/format';

/** Groups the learner is in now (not left), each with its group record. */
export function activeLinks(s: Student | null | undefined): GroupStudentLink[] {
  const all = s?.group_students ?? [];
  const links = all.filter((l) => !l.left_date && l.group);
  if (links.length) return links;
  // Older records: only `group` on the student. A student who left every group has links, all closed: no fallback.
  if (s?.group && all.length === 0) {
    return [{ id: `g${s.group.id}`, group_id: s.group.id, student_id: s.id, joined_date: null, left_date: null, group: s.group }];
  }
  return [];
}

/** Current groups first, then groups the learner has left (attendance history stays readable). */
export function historyLinks(s: Student | null | undefined): GroupStudentLink[] {
  const current = activeLinks(s);
  const seen = new Set(current.map((l) => String(l.group_id)));
  const past = (s?.group_students ?? [])
    .filter((l) => l.left_date && l.group && !seen.has(String(l.group_id)))
    .sort((a, b) => String(b.left_date).localeCompare(String(a.left_date)));
  return [...current, ...past];
}

export interface UpcomingLesson extends Lesson {
  groupName: string;
  key: string;
}

const nowHM = () => {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

/** Lessons not yet finished, soonest first. A lesson today counts until its end time. */
export function upcoming(byGroup: { groupName: string; lessons: Lesson[] }[]): UpcomingLesson[] {
  const today = todayKey();
  const hm = nowHM();
  const out: UpcomingLesson[] = [];
  for (const g of byGroup) {
    for (const l of g.lessons) {
      const k = dayKey(l.date);
      if (k < today) continue;
      const end = (l.end_time ?? l.start_time ?? l.time ?? '23:59').slice(0, 5);
      if (k === today && end < hm) continue;
      out.push({ ...l, groupName: g.groupName, key: k });
    }
  }
  return out.sort((a, b) =>
    a.key === b.key ? String(a.start_time ?? a.time).localeCompare(String(b.start_time ?? b.time)) : a.key.localeCompare(b.key),
  );
}

export type Mark = 'present' | 'absent' | 'unmarked' | 'upcoming';

export interface DayMark {
  lessonId: string;
  key: string;
  start: string | null;
  end: string | null;
  mark: Mark;
  reason?: string;
}

/** One learner's month in one group, from the group's monthly grid. */
export function monthMarks(grid: MonthlyGrid | undefined, studentId: string, joined?: string | null, left?: string | null): DayMark[] {
  if (!grid?.lessons?.length) return [];
  const att = Array.isArray(grid.attendance) ? {} : grid.attendance;
  const join = grid.student_join_dates?.[String(studentId)] || dayKey(joined ?? '') || '';
  const leftKey = left ? dayKey(left) : '';
  const today = todayKey();
  const out: DayMark[] = [];
  for (const l of grid.lessons) {
    const k = dayKey(l.date);
    if (join && k < join) continue;
    // After leaving, only lessons that still carry a mark are shown.
    if (leftKey && k >= leftKey && !att[String(l.id)]?.[String(studentId)]) continue;
    const rec = att[String(l.id)]?.[String(studentId)];
    let mark: Mark;
    if (rec) mark = rec.is_present ? 'present' : 'absent';
    else mark = k > today ? 'upcoming' : 'unmarked';
    out.push({ lessonId: String(l.id), key: k, start: l.start_time, end: l.end_time, mark, reason: rec?.reason });
  }
  return out;
}

export function tally(marks: DayMark[]) {
  const t = { present: 0, absent: 0, unmarked: 0, upcoming: 0 };
  for (const m of marks) t[m.mark]++;
  const counted = t.present + t.absent;
  return { ...t, percent: counted ? Math.round((t.present / counted) * 100) : null };
}
