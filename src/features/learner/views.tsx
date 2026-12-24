import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Fragment, useState, type ReactNode } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { api, fileUrl, type DebtsResponse, type Group, type MonthlyGrid, type Student } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  dayKey,
  dayLabel,
  fromKey,
  fullName,
  money,
  monthTitle,
  parityLabel,
  relativeDay,
  roomLabel,
  timeRange,
  weekday,
} from '@/lib/format';
import { payApi } from '@/lib/pay';
import { useLoad } from '@/lib/use-load';
import { Glass } from '@/ui/Glass';
import { Icon } from '@/ui/Icon';
import {
  Avatar,
  Button,
  Empty,
  ErrorBox,
  haptic,
  Loading,
  MonthSwitcher,
  Pill,
  Row,
  Section,
  Segmented,
  Skeleton,
  Stat,
  Tap,
  IconTile,
} from '@/ui/kit';
import { C, R, S, T } from '@/ui/theme';
import { AttendanceGrid, JournalSwitch, type CellInfo, type GridLesson, type GridPerson, type HwValue, type JournalView } from '@/features/attendance/Grid';
import { MonthCalendar } from '@/features/attendance/Calendar';
import type { MarkLesson } from '@/lib/lms';
import { branchName, lms, monthOf, useFeatures } from '@/lib/lms';
import { activeLinks, historyLinks, monthMarks, tally, upcoming, type DayMark, type UpcomingLesson } from './logic';
import { t as tr } from '@/lib/i18n';

/* ------------------------------------------------------------ overview */

export interface Overview {
  next: UpcomingLesson[];
  grids: { groupId: string; grid: MonthlyGrid; joined: string | null }[];
  debts: DebtsResponse | null;
}

export async function loadOverview(s: Student): Promise<Overview> {
  const links = activeLinks(s);
  const now = new Date();
  const [lessons, grids, debts] = await Promise.all([
    Promise.all(
      links.map((l) =>
        api
          .lessons(l.group_id)
          .then((ls) => ({ groupName: l.group?.name ?? '', lessons: ls }))
          .catch(() => ({ groupName: l.group?.name ?? '', lessons: [] })),
      ),
    ),
    Promise.all(
      links.map((l) =>
        api
          .monthly(l.group_id, now)
          .then((grid) => ({ groupId: String(l.group_id), grid, joined: l.joined_date }))
          .catch(() => null),
      ),
    ),
    api.debts(s.id).catch(() => null),
  ]);
  return { next: upcoming(lessons), grids: grids.filter(Boolean) as Overview['grids'], debts };
}

/** Everything a student (or a parent about a child) needs at a glance. */
export function OverviewBlocks({ student, data, loading, error, onRetry, paymentsHref, services }: {
  student: Student;
  data?: Overview;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  paymentsHref?: () => void;
  /** The services block: right after the next lesson and the two numbers. */
  services?: ReactNode;
}) {
  if (loading) return <Loading />;
  if (error && !data) return <ErrorBox message={error} onRetry={onRetry} />;
  if (!data) return null;

  const links = activeLinks(student);
  if (!links.length) {
    const last = historyLinks(student)[0];
    return <>{last?.left_date ? (
      <Empty
        icon="door"
        title={tr('Hozir guruhda o‘qimaydi')}
        text={tr('{g}: {d} kuni chiqqan. Eski davomat va to‘lovlar o‘z bo‘limlarida turibdi.', { g: last.group?.name ?? tr('Guruh'), d: dayLabel(dayKey(last.left_date)) })}
      />
    ) : (
      <Empty icon="school" title={tr('Hozircha guruh yo‘q')} text={tr('Guruhga qo‘shilgandan keyin darslar jadvali shu yerda chiqadi.')} />
    )}{services}</>;
  }

  const marks = data.grids.flatMap((g) => monthMarks(g.grid, student.id, g.joined));
  const t = tally(marks);
  const debt = data.debts?.total_debt ?? 0;
  const absences = marks.filter((m) => m.mark === 'absent').slice(-3).reverse();

  return (
    <>
      <LessonHero lesson={data.next[0]} later={data.next.slice(1, 3)} />

      <View style={styles.statsRow}>
        <View style={{ flex: 1 }}>
          <Stat
            icon="checkCircle"
            label={tr('Davomat')}
            hint={t.percent === null ? tr('hali belgilanmagan') : `${monthTitle(new Date()).split(' ')[0]}: ${tr('{a}/{b} dars', { a: t.present, b: t.present + t.absent })}`}
            value={t.percent === null ? '—' : t.percent}
            suffix={t.percent === null ? undefined : '%'}
            tone={t.percent === null ? C.ink3 : t.percent >= 80 ? C.present : t.percent >= 60 ? C.warn : C.absent}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Tap onPress={paymentsHref} disabled={!paymentsHref} accessibilityRole="button" accessibilityLabel={tr('To‘lovlar')}>
            <Stat
              icon="wallet"
              label={debt > 0 ? tr('Qarzdorlik') : tr('To‘lov')}
              value={debt > 0 ? money(debt) : tr('To‘langan')}
              suffix={debt > 0 ? ` ${tr('so‘m')}` : undefined}
              hint={debt > 0 ? tr('{n} oy uchun', { n: data.debts?.debts.length ?? 0 }) : tr('qarz yo‘q')}
              tone={debt > 0 ? C.absent : C.present}
            />
          </Tap>
        </View>
      </View>

      {services}

      <GroupsCard student={student} />

      {absences.length ? (
        <Section title={tr('Qoldirilgan darslar')}>
          <Glass style={{ paddingHorizontal: S.lg }}>
            {absences.map((a, i) => (
              <Row
                key={a.lessonId}
                last={i === absences.length - 1}
                left={<DateTile k={a.key} />}
                title={relativeDay(a.key)}
                subtitle={a.reason ? `Sabab: ${a.reason}` : tr('Sababi ko‘rsatilmagan')}
                right={<Pill tone="absent" label={tr('Kelmadi')} />}
              />
            ))}
          </Glass>
        </Section>
      ) : null}

      <TeachersCard groups={links.map((l) => l.group as Group)} />
    </>
  );
}

/* ---------------------------------------------------------- lesson hero */

export function LessonHero({ lesson, later = [] }: { lesson?: UpcomingLesson; later?: UpcomingLesson[] }) {
  const { accent } = useAuth();
  return (
    <Animated.View entering={FadeIn.duration(380)}>
      <LinearGradient
        colors={['#121838', accent.deep]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1.2, y: 1 }}
        style={[styles.hero, { boxShadow: '0 24px 48px -22px rgba(8,12,36,0.7)' } as object]}>
        <View style={styles.heroShine} pointerEvents="none" />
        {lesson ? (
          <>
            <View style={styles.heroTop}>
              <View style={styles.heroChip}>
                <Icon name="clock" size={13} color="#fff" />
                <Text style={styles.heroChipText}>{relativeDay(lesson.key)}</Text>
              </View>
              {lesson.room?.name ? (
                <View style={styles.heroChip}>
                  <Icon name="door" size={13} color="#fff" />
                  <Text style={styles.heroChipText}>{roomLabel(lesson.room.name)}</Text>
                </View>
              ) : null}
            </View>
            <Text style={styles.heroTime}>{timeRange(lesson.start_time ?? lesson.time, lesson.end_time) || '—'}</Text>
            <Text style={styles.heroGroup} numberOfLines={1}>
              {lesson.groupName}
            </Text>
            {later.length ? (
              <View style={styles.heroLater}>
                {later.map((l) => (
                  <Text key={`${l.id}`} style={styles.heroLaterText} numberOfLines={1}>
                    {weekday(l.key, true)}, {dayLabel(l.key)} · {timeRange(l.start_time ?? l.time, l.end_time)}
                  </Text>
                ))}
              </View>
            ) : null}
          </>
        ) : (
          <>
            <Text style={styles.heroLabel}>{tr('Keyingi dars')}</Text>
            <Text style={[styles.heroGroup, { marginTop: S.sm }]}>{tr('Jadvalda yangi dars yo‘q')}</Text>
            <Text style={styles.heroLaterText}>{tr('Dars qo‘shilishi bilan shu yerda ko‘rinadi.')}</Text>
          </>
        )}
      </LinearGradient>
    </Animated.View>
  );
}

/* ------------------------------------------------------------- teachers */

export function TeachersCard({ groups }: { groups: Group[] }) {
  const { accent } = useAuth();
  // Every group's teachers; one who teaches two of the groups stands once, with both names.
  const people: { p: NonNullable<Group['mainTeacher']>; role: string; groups: string[] }[] = [];
  for (const g of groups) {
    for (const [p, role] of [[g.mainTeacher, tr('Asosiy ustoz')], [g.supportTeacher, tr('Yordamchi ustoz')]] as const) {
      if (!p) continue;
      const known = people.find((x) => String(x.p.id) === String(p.id));
      if (!known) people.push({ p, role, groups: [g.name] });
      else if (!known.groups.includes(g.name)) known.groups.push(g.name);
    }
  }
  if (!people.length) return null;
  return (
    <Section title={tr('Ustozlar')}>
      <Glass style={{ paddingHorizontal: S.lg }}>
        {people.map(({ p: t, role, groups: names }, i) => (
          <Row
            key={t.id}
            last={i === people.length - 1}
            left={<Avatar uri={fileUrl(t.photo, 'teachers')} person={t} />}
            title={fullName(t)}
            subtitle={`${role} · ${names.join(', ')}`}
            right={
              t.phone_number ? (
                <Tap
                  onPress={() => {
                    haptic.tap();
                    Linking.openURL(`tel:${t.phone_number}`).catch(() => {});
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={tr('{n}ga qo‘ng‘iroq', { n: fullName(t) })}
                  hitSlop={6}>
                  <View style={[styles.call, { backgroundColor: accent.soft }]}>
                    <Icon name="phone" size={18} color={accent.deep} />
                  </View>
                </Tap>
              ) : undefined
            }
          />
        ))}
      </Glass>
    </Section>
  );
}

/* --------------------------------------------------------------- groups */

const groupTime = (g: Group) => {
  const n = new Map<string, number>();
  for (const l of g.lessons ?? []) {
    const k = timeRange(l.start_time ?? l.time, l.end_time);
    if (k) n.set(k, (n.get(k) ?? 0) + 1);
  }
  return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
};

/** Every group the learner studies in: its branch, days, time and room. */
export function GroupsCard({ student }: { student: Student }) {
  const { accent } = useAuth();
  const f = useFeatures();
  const groups = activeLinks(student).map((l) => l.group as Group);
  if (!groups.length) return null;
  return (
    <Section title={groups.length > 1 ? tr('Guruhlar') : tr('Guruh')}>
      <Glass style={{ paddingHorizontal: S.lg }}>
        {groups.map((g, i) => {
          const branch = branchName(f, g);
          const when = [parityLabel(g.parity), groupTime(g)].filter(Boolean).join(', ');
          return (
            <Row
              key={g.id}
              last={i === groups.length - 1}
              left={<IconTile icon="groups" color={accent.deep} bg={accent.soft} size={44} />}
              title={g.name}
              subtitle={when || undefined}
              below={
                branch || g.room?.name ? (
                  <>
                    {branch ? <Pill tone="accent" icon="pin" label={branch} /> : null}
                    {g.room?.name ? <Pill tone="none" icon="door" label={roomLabel(g.room.name)} /> : null}
                  </>
                ) : undefined
              }
            />
          );
        })}
      </Glass>
    </Section>
  );
}

/** Which group and branch the month below belongs to. */
function GroupLine({ group }: { group?: Group | null }) {
  const { accent } = useAuth();
  const branch = branchName(useFeatures(), group);
  if (!group) return null;
  return (
    <View style={styles.groupLine}>
      <Text style={[T.head, { flexShrink: 1 }]} numberOfLines={1}>{group.name}</Text>
      {branch ? (
        <View style={styles.branch}>
          <Icon name="pin" size={13} color={accent.deep} />
          <Text style={[T.small, { color: accent.deep, fontWeight: '700' }]} numberOfLines={1}>{branch}</Text>
        </View>
      ) : null}
    </View>
  );
}

/* ----------------------------------------------------------- attendance */

export function DateTile({ k, dim }: { k: string; dim?: boolean }) {
  const { accent } = useAuth();
  const d = Number(k.slice(8, 10));
  return (
    <View style={[styles.dateTile, { backgroundColor: dim ? C.noneSoft : accent.soft }]}>
      <Text style={[styles.dateNum, { color: dim ? C.ink3 : accent.deep }]}>{d}</Text>
      <Text style={[styles.dateDay, { color: dim ? C.ink3 : accent.deep }]}>{weekday(k, true)}</Text>
    </View>
  );
}

export function AttendanceView({ student, tick = 0 }: { student: Student; tick?: number }) {
  const links = historyLinks(student);
  const [gid, setGid] = useState<string>(links[0] ? String(links[0].group_id) : '');
  // A group the learner has left opens on its last month, where the marks are.
  const startMonth = (l?: (typeof links)[number]) => {
    const n = l?.left_date ? fromKey(dayKey(l.left_date)) : new Date();
    return new Date(n.getFullYear(), n.getMonth(), 1);
  };
  const [month, setMonth] = useState(() => startMonth(links[0]));
  const pickGroup = (id: string) => {
    setGid(id);
    setMonth(startMonth(links.find((l) => String(l.group_id) === id)));
  };
  const link = links.find((l) => String(l.group_id) === gid) ?? links[0];
  const { role } = useAuth();
  // Students see the whole group, like the web panel; a parent sees only their own child's row.
  const wholeGroup = role === 'student' && !link?.left_date;
  const f = useFeatures();
  // Davomat and uy ishi share one grid: the corner switch swaps ticks for homework percents.
  const hwOn = !!f && f.homework_mode !== 'off';
  const q = useLoad(async () => {
    if (!link) return undefined;
    const [grid, people, marks] = await Promise.all([
      api.monthly(link.group_id, month),
      wholeGroup ? api.groupStudents(link.group_id).catch(() => [] as Student[]) : Promise.resolve([] as Student[]),
      hwOn ? lms.studentMarks(monthOf(month), student.id).catch(() => []) : Promise.resolve([]),
    ]);
    const list = people.some((p) => String(p.id) === String(student.id)) ? people : [student, ...people];
    // Homework per person and lesson, the unit code per lesson, and the month averages.
    const g = marks.find((m) => String(m.group.id) === String(link.group_id));
    const rows = (g?.rows ?? (g ? [{ student_id: Number(student.id), avg: g.avg, cells: g.cells }] : [])).map((r) => ({ id: r.student_id, avg: r.avg, cells: r.cells }));
    const { hw, hwAvg, units } = hwMaps(rows, g?.lessons ?? []);
    return { grid, people: list, hw, hwAvg, units, mine: g?.avg ?? null, groupAvg: g?.group_avg ?? null };
  }, [link?.group_id, month.getTime(), tick, wholeGroup, hwOn]);

  if (!links.length) {
    return <Empty icon="calendar" title={tr('Davomat yo‘q')} text={tr('Guruhga qo‘shilgandan keyin davomat shu yerda ko‘rinadi.')} />;
  }

  const marks: DayMark[] = monthMarks(q.data?.grid, student.id, link?.joined_date, link?.left_date);
  const t = tally(marks);

  return (
    <>
      {links.length > 1 ? (
        <Segmented
          value={gid}
          onChange={pickGroup}
          items={links.map((l) => ({ key: String(l.group_id), label: l.group?.name ?? tr('Guruh') }))}
        />
      ) : null}
      {link?.left_date ? (
        <Glass style={styles.leftNote}>
          <Icon name="door" size={16} color={C.warn} />
          <Text style={[T.small, { flex: 1, color: C.ink2 }]}>
            {tr('{g}: {d} kuni guruhdan chiqqan. Quyida eski davomat.', { g: link.group?.name ?? tr('Guruh'), d: dayLabel(dayKey(link.left_date)) })}
          </Text>
        </Glass>
      ) : null}
      <GroupLine group={link?.group} />
      <MonthSwitcher date={month} onChange={setMonth} />

      {q.loading ? (
        <View style={{ gap: S.md }}>
          <Skeleton h={92} />
          <Skeleton h={300} />
        </View>
      ) : q.error && !q.data ? (
        <ErrorBox message={q.error} onRetry={q.reload} />
      ) : (
        <>
          {marks.length ? (
            <JournalBoard
              hwOn={hwOn}
              attStats={[
                { n: t.present, label: tr('Keldi'), color: C.present },
                { n: t.absent, label: tr('Kelmadi'), color: C.absent },
                { n: t.percent === null ? '—' : `${t.percent}%`, label: tr('Davomat'), color: C.ink },
              ]}
              hwStats={[
                { n: pctText(q.data?.mine), label: role === 'student' ? tr('Sizning uy ishingiz') : tr('Uy ishi'), color: pctColor(q.data?.mine) },
                { n: pctText(q.data?.groupAvg), label: tr('Guruh o‘rtachasi'), color: pctColor(q.data?.groupAvg) },
              ]}
              grid={q.data?.grid}
              people={q.data?.people ?? [student]}
              meId={student.id}
              meLabel={role === 'student' ? tr('Siz') : null}
              leftDates={link?.left_date ? { [String(student.id)]: link.left_date } : undefined}
              hw={q.data?.hw}
              hwAvg={q.data?.hwAvg}
              units={q.data?.units}
              calendar={<MonthCalendar key={month.getTime()} month={month} marks={marks} />}
              alone={!wholeGroup}
            />
          ) : (
            <Empty icon="calendar" title={tr('Bu oyda dars yo‘q')} text={tr('Boshqa oyni tanlab ko‘ring.')} />
          )}
        </>
      )}
    </>
  );
}

export const pctText = (v: number | null | undefined) => (v === null || v === undefined ? '—' : `${Math.round(v)}%`);
export const pctColor = (v: number | null | undefined) => (v === null || v === undefined ? C.ink3 : v >= 80 ? C.present : C.absent);

export interface BoardStat { n: number | string; label: string; color: string }

/**
 * The journal table everyone sees the same way (web: components/app/screens/Journal.tsx): a summary
 * card, the ✓ / % switch and one grid. Only the teacher passes onCell / onLesson, and they work in
 * the ✓ (attendance) view only.
 */
export function JournalBoard({ hwOn, attStats, hwStats, grid, people, hw, hwAvg, units, meId, meLabel, leftDates, onCell, onLesson, lessonStatus, calendar, alone }: {
  /** The learner's own month, shown in the ✓ view above the group's table. */
  calendar?: ReactNode;
  /** Only the learner's own row is known (a parent, a group already left): the calendar says it all. */
  alone?: boolean;
  hwOn: boolean;
  attStats: BoardStat[];
  hwStats: BoardStat[];
  grid: MonthlyGrid | undefined;
  people: GridPerson[];
  hw?: Record<string, Record<string, HwValue>>;
  hwAvg?: Record<string, number | null | undefined>;
  units?: Record<string, string>;
  meId?: string | number;
  meLabel?: string | null;
  leftDates?: Record<string, string | null | undefined>;
  onCell?: (c: CellInfo) => void;
  onLesson?: (l: GridLesson) => void;
  lessonStatus?: Record<string, 'marked' | 'partial' | 'unmarked'>;
}) {
  const [view, setView] = useState<JournalView>('att');
  const v: JournalView = hwOn ? view : 'att';
  const stats = v === 'hw' ? hwStats : attStats;
  return (
    <>
      <Glass style={styles.tally}>
        {stats.map((x, i) => (
          <Fragment key={x.label}>
            {i ? <View style={styles.tallyLine} /> : null}
            <TallyCell n={x.n} label={x.label} color={x.color} />
          </Fragment>
        ))}
      </Glass>
      {hwOn ? (
        <View style={styles.switchRow}>
          <Text style={[T.head, { flex: 1 }]}>{v === 'hw' ? tr('Uy ishi foizi') : tr('Davomat')}</Text>
          <JournalSwitch value={view} onChange={setView} />
        </View>
      ) : null}
      {v === 'att' ? calendar : null}
      {v === 'att' && calendar && alone ? null : (
        <>
      {v === 'att' && calendar ? <Text style={T.head}>{tr('Butun guruh')}</Text> : null}
      <AttendanceGrid
        grid={grid}
        people={people}
        meId={meId}
        meLabel={meLabel}
        leftDates={leftDates}
        view={v}
        hw={hw}
        hwAvg={hwAvg}
        units={units}
        lessonStatus={v === 'att' ? lessonStatus : undefined}
        onCell={v === 'att' ? onCell : undefined}
        onLesson={v === 'att' ? onLesson : undefined}
      />
        </>
      )}
    </>
  );
}

/** Homework of a group's month as the board's maps (shared by the student and the teacher views). */
export function hwMaps(rows: { id: number | string; avg: number | null; cells: { lesson_id: number; hw?: number | null }[] }[], lessons: MarkLesson[]) {
  const hw: Record<string, Record<string, HwValue>> = {};
  const hwAvg: Record<string, number | null> = {};
  for (const r of rows) {
    const m: Record<string, HwValue> = {};
    for (const c of r.cells) m[String(c.lesson_id)] = c.hw;
    hw[String(r.id)] = m;
    hwAvg[String(r.id)] = r.avg;
  }
  const units: Record<string, string> = {};
  for (const l of lessons) {
    const code = l.day_type === 'exam' ? tr('Imtihon') : l.day_type === 'revision' ? 'Rev' : l.unit?.code || '';
    if (code) units[String(l.id)] = code;
  }
  return { hw, hwAvg, units };
}

function TallyCell({ n, label, color }: { n: number | string; label: string; color: string }) {
  return (
    <View style={styles.tallyCell}>
      <Text style={[T.num, { fontSize: 26, lineHeight: 30, color }]}>{n}</Text>
      <Text style={T.small}>{label}</Text>
    </View>
  );
}

/* ------------------------------------------------------------- payments */

export function PaymentsView({ studentId, tick = 0, name }: { studentId: string; tick?: number; name?: string }) {
  const q = useLoad(
    () => Promise.all([api.debts(studentId), payApi.methods(studentId).catch(() => []), payApi.proofs(studentId).catch(() => [])]),
    [studentId, tick],
    0, // back from the payment screen: show the new state at once
  );
  if (q.loading) return <Loading />;
  if (q.error && !q.data) return <ErrorBox message={q.error} onRetry={q.reload} />;
  const [d, methods, proofs] = q.data ?? [];
  if (!d) return null;
  const open = (proofs ?? []).filter((p) => p.status !== 'approved').slice(0, 5);
  const debts = [...(d.debts ?? [])].sort((a, b) => a.year - b.year || a.month - b.month);
  const paid = [...(d.paid_payments ?? [])].sort((a, b) => b.year - a.year || b.month - a.month);
  const clear = (d.total_debt ?? 0) <= 0;

  return (
    <>
      <Glass style={styles.debtCard}>
        <View style={[styles.debtIcon, { backgroundColor: clear ? C.presentSoft : C.absentSoft }]}>
          <Icon name={clear ? 'checkCircle' : 'wallet'} size={24} color={clear ? C.present : C.absent} />
        </View>
        <Text style={T.small}>{clear ? tr('Qarzdorlik yo‘q') : tr('Umumiy qarzdorlik')}</Text>
        <Text style={[T.num, clear ? { fontSize: 28, lineHeight: 36 } : { fontSize: 38, lineHeight: 44 }, { color: clear ? C.present : C.absent }]} numberOfLines={1} adjustsFontSizeToFit>
          {clear ? tr('Hammasi to‘langan') : money(d.total_debt)}
          {clear ? null : <Text style={{ fontSize: 18 }}> {tr('so‘m')}</Text>}
        </Text>
        {(d.paid_total ?? 0) > 0 ? <Text style={T.sub}>Jami to‘langan: {money(d.paid_total)} so‘m</Text> : null}
        {!clear && methods?.length ? (
          <Button
            label={tr('To‘lash')}
            icon="wallet"
            style={{ alignSelf: 'stretch', marginTop: S.md }}
            onPress={() => router.push({ pathname: '/pay', params: { student: studentId, ...(name ? { name } : {}) } })}
          />
        ) : null}
      </Glass>

      {open.length ? (
        <Section title={tr('Yuborilgan skrinshotlar')}>
          <Glass style={{ paddingHorizontal: S.lg }}>
            {open.map((p, i) => (
              <Row
                key={p.id}
                last={i === open.length - 1}
                left={<IconTile icon={p.status === 'pending' ? 'pending' : 'xCircle'} color={p.status === 'pending' ? C.warn : C.absent} bg={p.status === 'pending' ? C.warnSoft : C.absentSoft} />}
                title={`${money(p.amount)} ${tr('so‘m')}`}
                subtitle={p.status === 'pending' ? `${tr('Administrator tekshirmoqda')} · ${dayLabel(dayKey(new Date(p.created_at)))}` : `${tr('Rad etildi')}: ${p.reject_reason || tr('sabab ko‘rsatilmagan')}`}
                right={<Pill tone={p.status === 'pending' ? 'warn' : 'absent'} label={p.status === 'pending' ? tr('Kutilmoqda') : tr('Rad etildi')} />}
              />
            ))}
          </Glass>
        </Section>
      ) : null}

      {debts.length ? (
        <Section title={tr('To‘lanishi kerak')}>
          <Glass style={{ paddingHorizontal: S.lg }}>
            {debts.map((x, i) => (
              <Row
                key={`${x.group_id}-${x.year}-${x.month}`}
                last={i === debts.length - 1}
                left={<MonthTile m={x.month} tone={x.status === 'partial' ? 'warn' : 'absent'} />}
                title={`${x.month_name} ${x.year}`}
                subtitle={x.group_name}
                right={
                  <View style={{ alignItems: 'flex-end', gap: 4 }}>
                    <Text style={[T.num, { fontSize: 16, color: C.absent }]}>{money(x.amount)}</Text>
                    <Pill tone={x.status === 'partial' ? 'warn' : 'absent'} label={x.status === 'partial' ? tr('Qisman') : tr('To‘lanmagan')} />
                  </View>
                }
              />
            ))}
          </Glass>
        </Section>
      ) : null}

      <Section title={tr('To‘lovlar tarixi')}>
        {paid.length ? (
          <Glass style={{ paddingHorizontal: S.lg }}>
            {paid.map((p, i) => (
              <Row
                key={p.id}
                last={i === paid.length - 1}
                left={<MonthTile m={p.month} tone="present" />}
                title={`${p.month_name} ${p.year}`}
                subtitle={[p.group_name, p.paid_at ? dayLabel(p.paid_at.slice(0, 10)) : '', payType(p.payment_type)].filter(Boolean).join(' · ')}
                right={<Text style={[T.num, { fontSize: 16, color: C.present }]}>{money(p.amount)}</Text>}
              />
            ))}
          </Glass>
        ) : (
          <Empty icon="money" title={tr('Hali to‘lov yo‘q')} />
        )}
      </Section>
    </>
  );
}

function payType(t: string | null) {
  if (!t) return '';
  const m: Record<string, string> = { naqt: tr('Naqd'), naqd: tr('Naqd'), cash: tr('Naqd'), card: tr('Karta'), karta: tr('Karta'), click: 'Click', payme: 'Payme', uzum: 'Uzum Bank', paynet: 'Paynet', mixed: tr('Aralash') };
  return m[t.toLowerCase()] ?? t;
}

function MonthTile({ m, tone }: { m: number; tone: 'present' | 'absent' | 'warn' }) {
  const c = tone === 'present' ? [C.present, C.presentSoft] : tone === 'warn' ? [C.warn, C.warnSoft] : [C.absent, C.absentSoft];
  const names = ['Yan', 'Fev', 'Mar', 'Apr', 'May', 'Iyn', 'Iyl', 'Avg', 'Sen', 'Okt', 'Noy', 'Dek'];
  return (
    <View style={[styles.dateTile, { backgroundColor: c[1] }]}>
      <Text style={[styles.dateDay, { color: c[0], fontSize: 13 }]}>{names[m - 1]}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  groupLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: S.md, paddingHorizontal: S.lg, paddingVertical: S.md, borderRadius: R.md, backgroundColor: 'rgba(255,255,255,0.82)' },
  branch: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 },
  leftNote: { flexDirection: 'row', alignItems: 'center', gap: S.sm, paddingHorizontal: S.lg, paddingVertical: S.md },
  statsRow: { flexDirection: 'row', gap: S.md },
  hero: { borderRadius: R.xl, padding: S.xl, gap: 6, overflow: 'hidden', minHeight: 168 },
  heroShine: {
    position: 'absolute',
    top: -120,
    right: -80,
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  heroTop: { flexDirection: 'row', gap: S.sm, flexWrap: 'wrap' },
  heroChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    height: 26,
    borderRadius: R.pill,
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  heroChipText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  heroLabel: { color: 'rgba(255,255,255,0.85)', fontSize: 14, fontWeight: '600' },
  heroTime: {
    color: '#fff',
    fontSize: 40,
    lineHeight: 46,
    fontWeight: '800',
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
    marginTop: S.sm,
  },
  heroGroup: { color: '#fff', fontSize: 18, fontWeight: '700', letterSpacing: -0.2 },
  heroLater: { marginTop: S.md, paddingTop: S.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.35)', gap: 3 },
  heroLaterText: { color: 'rgba(255,255,255,0.88)', fontSize: 14, fontWeight: '500', fontVariant: ['tabular-nums'] },
  call: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  dateTile: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  dateNum: { fontSize: 18, lineHeight: 20, fontWeight: '800', fontVariant: ['tabular-nums'] },
  dateDay: { fontSize: 11, fontWeight: '700' },
  tally: { flexDirection: 'row', paddingVertical: S.lg, alignItems: 'center' },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingHorizontal: S.xs },
  tallyCell: { flex: 1, alignItems: 'center', gap: 2 },
  tallyLine: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch', backgroundColor: C.line },
  debtCard: { padding: S.xl, alignItems: 'center', gap: 6 },
  debtIcon: { width: 52, height: 52, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
});
