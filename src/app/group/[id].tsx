import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Linking, StyleSheet, TextInput, View } from 'react-native';
import { api, fileUrl, type GroupPaymentRow, type Student } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { dayKey, dayLabel, fullName, money, prettyPhone, timeRange, todayKey } from '@/lib/format';
import { useLoad } from '@/lib/use-load';
import type { CellInfo } from '@/features/attendance/Grid';
import { CellSheet, type CellSaved } from '@/features/attendance/CellSheet';
import { DateTile, hwMaps, JournalBoard, pctColor, pctText } from '@/features/learner/views';
import { lms, monthOf, useFeatures } from '@/lib/lms';
import { TopBar } from '@/features/shared/TopBar';
import { Glass } from '@/ui/Glass';
import { Icon } from '@/ui/Icon';
import { Avatar, Empty, ErrorBox, haptic, Loading, MonthSwitcher, Pill, Row, Screen, Segmented, Tap } from '@/ui/kit';
import { C, R, S } from '@/ui/theme';
import { t } from '@/lib/i18n';

type Tab = 'table' | 'lessons' | 'students';

export default function GroupDetail() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const { accent } = useAuth();
  const [tab, setTab] = useState<Tab>('table');
  const [cell, setCell] = useState<CellInfo | null>(null);
  const [month, setMonth] = useState(() => {
    const n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), 1);
  });
  const [search, setSearch] = useState('');

  const grid = useLoad(() => api.monthly(id, month), [id, month.getTime()]);
  const people = useLoad(async () => {
    const [students, pays] = await Promise.all([
      api.groupStudents(id),
      api.groupPayments(id, month).catch(() => [] as GroupPaymentRow[]),
    ]);
    const payBy = new Map(pays.map((p) => [String(p.student.id), p]));
    return { students, payBy };
  }, [id, month.getTime()]);

  const f = useFeatures();
  const hwOn = !!f && f.homework_mode !== 'off';
  // The same homework data the students see in their journal (percents, unit codes, averages).
  const hwq = useLoad(async () => {
    if (!hwOn) return null;
    const m = await lms.marks(id, monthOf(month)).catch(() => null);
    if (!m) return null;
    const maps = hwMaps(m.rows.map((r) => ({ id: r.student.id, avg: r.avg, cells: r.cells })), m.lessons);
    const avgs = m.rows.map((r) => r.avg).filter((v): v is number => typeof v === 'number');
    return { ...maps, groupAvg: avgs.length ? avgs.reduce((x, y) => x + y, 0) / avgs.length : null, below: avgs.filter((v) => v < 80).length };
  }, [id, month.getTime(), hwOn]);

  const roster = people.data?.students.length ?? 0;
  const today = todayKey();

  const lessons = useMemo(() => {
    const g = grid.data;
    if (!g) return [];
    const att = Array.isArray(g.attendance) ? {} : g.attendance;
    return g.lessons.map((l) => {
      const marks = Object.values(att[String(l.id)] ?? {});
      return {
        ...l,
        key: dayKey(l.date),
        present: marks.filter((m) => m.is_present).length,
        absent: marks.filter((m) => !m.is_present).length,
      };
    });
  }, [grid.data]);

  const openLesson = (l: { id: string; key: string }) =>
    router.push({ pathname: '/lesson/[id]', params: { id: l.id, groupId: String(id), date: l.key, name: name ?? '' } });

  // Header dot per day: everyone in the current roster marked (green) or only some (amber).
  const lessonStatus = useMemo(() => {
    const out: Record<string, 'marked' | 'partial' | 'unmarked'> = {};
    const ids = (people.data?.students ?? []).map((s) => String(s.id));
    const joins = grid.data?.student_join_dates ?? {};
    for (const l of lessons) {
      const due = ids.filter((sid) => !joins[sid] || joins[sid].slice(0, 10) <= l.key);
      const att = grid.data && !Array.isArray(grid.data.attendance) ? grid.data.attendance[String(l.id)] ?? {} : {};
      const done = due.filter((sid) => att[sid]).length;
      out[String(l.id)] = done === 0 ? 'unmarked' : done < due.length ? 'partial' : 'marked';
    }
    return out;
  }, [lessons, people.data, grid.data]);

  /** The month's attendance over the whole group: the teacher's version of the student's summary card. */
  const attTotals = useMemo(() => {
    let present = 0;
    let absent = 0;
    for (const l of lessons) {
      present += l.present;
      absent += l.absent;
    }
    return { present, absent, percent: present + absent ? Math.round((present / (present + absent)) * 100) : null };
  }, [lessons]);

  const applySaved = (v: CellSaved) => {
    const g = grid.data;
    if (!g) return;
    const att = Array.isArray(g.attendance) ? {} : g.attendance;
    grid.setData({
      ...g,
      attendance: { ...att, [v.lessonId]: { ...(att[v.lessonId] ?? {}), [v.studentId]: { is_present: v.is_present, reason: v.reason } } },
    });
  };

  const filtered = useMemo(() => {
    const list = people.data?.students ?? [];
    const s = search.trim().toLowerCase();
    const out = s ? list.filter((p) => fullName(p).toLowerCase().includes(s) || p.phone_number?.includes(s)) : list;
    return [...out].sort((a, b) => fullName(a).localeCompare(fullName(b)));
  }, [people.data, search]);

  const debtors = people.data ? [...people.data.payBy.values()].filter((p) => p.debt > 0).length : 0;

  return (
    <Screen
      refreshing={grid.refreshing || people.refreshing}
      onRefresh={() => {
        grid.refresh();
        people.refresh();
      }}>
      <TopBar title={name ?? 'Guruh'} subtitle={people.data ? `${roster} o‘quvchi${debtors ? ` · ${debtors} ta qarzdor` : ''}` : undefined} />
      <Segmented<Tab>
        value={tab}
        onChange={setTab}
        items={[
          { key: 'table', label: 'Jadval' },
          { key: 'lessons', label: 'Darslar' },
          { key: 'students', label: 'O‘quvchilar' },
        ]}
      />
      <MonthSwitcher date={month} onChange={setMonth} />

      {tab === 'table' ? (
        grid.loading || people.loading ? (
          <Loading />
        ) : grid.error && !grid.data ? (
          <ErrorBox message={grid.error} onRetry={grid.reload} />
        ) : lessons.length ? (
          <JournalBoard
            hwOn={hwOn}
            attStats={[
              { n: attTotals.present, label: t('Keldi'), color: C.present },
              { n: attTotals.absent, label: t('Kelmadi'), color: C.absent },
              { n: attTotals.percent === null ? '—' : `${attTotals.percent}%`, label: t('Davomat'), color: C.ink },
            ]}
            hwStats={[
              { n: pctText(hwq.data?.groupAvg), label: t('Guruh o‘rtachasi'), color: pctColor(hwq.data?.groupAvg) },
              { n: hwq.data ? hwq.data.below : '—', label: t('{n}% dan past', { n: 80 }), color: hwq.data?.below ? C.absent : C.ink3 },
            ]}
            grid={grid.data}
            people={people.data?.students ?? []}
            hw={hwq.data?.hw}
            hwAvg={hwq.data?.hwAvg}
            units={hwq.data?.units}
            lessonStatus={lessonStatus}
            onCell={setCell}
            onLesson={openLesson}
          />
        ) : (
          <Empty icon="calendar" title={t('Bu oyda dars yo‘q')} />
        )
      ) : tab === 'lessons' ? (
        grid.loading ? (
          <Loading />
        ) : grid.error && !grid.data ? (
          <ErrorBox message={grid.error} onRetry={grid.reload} />
        ) : lessons.length ? (
          <Glass style={{ paddingHorizontal: S.lg }}>
            {lessons.map((l, i) => {
              const future = l.key > today;
              const done = l.present + l.absent;
              return (
                <Row
                  key={l.id}
                  last={i === lessons.length - 1}
                  onPress={() => {
                    haptic.tap();
                    openLesson({ id: String(l.id), key: l.key });
                  }}
                  left={<DateTile k={l.key} dim={future} />}
                  title={l.key === today ? `Bugun, ${dayLabel(l.key)}` : dayLabel(l.key)}
                  subtitle={[timeRange(l.start_time, l.end_time), done ? `${l.present} keldi · ${l.absent} kelmadi` : ''].filter(Boolean).join(' · ')}
                  right={
                    future ? (
                      <Pill tone="accent" label={t('Kutilmoqda')} />
                    ) : done === 0 ? (
                      <Pill tone={l.key === today ? 'warn' : 'none'} icon="pending" label={t('Belgilanmagan')} />
                    ) : roster && done < roster ? (
                      <Pill tone="warn" label={`${done}/${roster}`} />
                    ) : (
                      <Pill tone="present" icon="checkCircle" label={t('Tayyor')} />
                    )
                  }
                />
              );
            })}
          </Glass>
        ) : (
          <Empty icon="calendar" title={t('Bu oyda dars yo‘q')} />
        )
      ) : people.loading ? (
        <Loading />
      ) : people.error && !people.data ? (
        <ErrorBox message={people.error} onRetry={people.reload} />
      ) : (
        <>
          <Glass radius={R.md} strong style={styles.search}>
            <Icon name="search" size={17} color={C.ink3} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder={t('Ism yoki telefon bo‘yicha qidirish')}
              placeholderTextColor={C.ink3}
              style={styles.searchInput}
              selectionColor={accent.tint}
              autoCorrect={false}
              accessibilityLabel={t('Qidirish')}
              clearButtonMode="while-editing"
            />
          </Glass>
          {filtered.length ? (
            <Glass style={{ paddingHorizontal: S.lg }}>
              {filtered.map((s, i) => (
                <StudentRow key={s.id} s={s} pay={people.data?.payBy.get(String(s.id))} last={i === filtered.length - 1} />
              ))}
            </Glass>
          ) : (
            <Empty icon="search" title={search ? 'Hech kim topilmadi' : 'Guruhda o‘quvchi yo‘q'} />
          )}
        </>
      )}
      <CellSheet cell={cell} onClose={() => setCell(null)} onSaved={applySaved} />
    </Screen>
  );
}

function StudentRow({ s, pay, last }: { s: Student; pay?: GroupPaymentRow; last: boolean }) {
  const { accent } = useAuth();
  const pill = !pay ? null : pay.debt <= 0 ? (
    <Pill tone="present" label={t('To‘lagan')} />
  ) : pay.paid_amount > 0 ? (
    <Pill tone="warn" label={`Qarz ${money(pay.debt)}`} />
  ) : (
    <Pill tone="absent" label={`Qarz ${money(pay.debt)}`} />
  );
  return (
    <Row
      last={last}
      left={<Avatar uri={fileUrl(s.photo, 'students')} person={s} size={40} />}
      title={fullName(s)}
      subtitle={s.phone_number ? prettyPhone(s.phone_number) : undefined}
      below={pill}
      right={
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm }}>
          {s.phone_number ? (
            <Tap
              onPress={() => Linking.openURL(`tel:${s.phone_number}`).catch(() => {})}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={`${fullName(s)}ga qo‘ng‘iroq`}>
              <View style={[styles.call, { backgroundColor: accent.soft }]}>
                <Icon name="phone" size={16} color={accent.deep} />
              </View>
            </Tap>
          ) : null}
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: S.sm, paddingHorizontal: S.lg, height: 48 },
  searchInput: { flex: 1, height: '100%', fontSize: 16, color: C.ink, outlineStyle: 'none' } as object,
  call: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
