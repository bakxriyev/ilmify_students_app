import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { api, type CheckRecord } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { clock, greeting, relativeDay, roomLabel, timeRange, todayKey } from '@/lib/format';
import { branchName, useFeatures } from '@/lib/lms';
import { useLoad } from '@/lib/use-load';
import { distinctStudents, loadGroups, lessonsOn, nextLessonDay, STATUS } from '@/features/teacher/data';
import { NewsStrip } from '@/features/shared/NewsStrip';
import { StoriesRow } from '@/features/shared/Stories';
import { LearnStrip } from '@/features/learn/shared';
import { SupportCard } from '@/features/support/shared';
import { RatingCard } from '@/features/survey/shared';
import { loadStories } from '@/lib/feed';
import { useUnread } from '@/features/shared/notices';
import { HeaderActions } from '@/features/chat/HeaderActions';
import { Glass } from '@/ui/Glass';
import { Icon } from '@/ui/Icon';
import { Empty, ErrorBox, IconTile, Loading, Pill, Screen, Section, Stat, Tap } from '@/ui/kit';
import { C, S, T } from '@/ui/theme';
import { t } from '@/lib/i18n';

export default function TeacherToday() {
  const { id, user, accent } = useMe();
  const unread = useUnread();
  const q = useLoad(async () => {
    const [groups, status, records, news] = await Promise.all([
      loadGroups(id),
      api.todayStatus().catch(() => ({}) as Record<string, string>),
      api.myRecords(1).catch(() => [] as CheckRecord[]),
      api.news(),
      loadStories(),
    ]);
    // Status per lesson from the group's own marks against its current roster.
    // (The server's today-status also counts students who left the group, so it can say "partial" when all are marked.)
    const k = todayKey();
    const withLessons = groups.filter((g) => lessonsOn(g, k).length > 0);
    const grids = await Promise.all(withLessons.map((g) => api.monthly(g.id, new Date()).catch(() => null)));
    const lessonStatus: Record<string, string> = {};
    withLessons.forEach((g, i) => {
      const grid = grids[i];
      if (!grid || g.studentIds.length === 0) return;
      const marks = Array.isArray(grid.attendance) ? {} : grid.attendance;
      const joins = grid.student_join_dates ?? {};
      const roster = g.studentIds.filter((sid) => !joins[sid] || joins[sid].slice(0, 10) <= k);
      for (const l of lessonsOn(g, k)) {
        const m = marks[String(l.id)] ?? {};
        const done = roster.filter((sid) => m[sid]).length;
        lessonStatus[String(l.id)] = done === 0 ? 'unmarked' : done < roster.length ? 'partial' : 'marked';
      }
    });
    return { groups, status, lessonStatus, record: records.find((r) => r.date?.slice(0, 10) === k) ?? null, news };
  }, [id]);

  const f = useFeatures();
  const today = todayKey();
  const d = q.data;
  const lessons = d
    ? d.groups
        .flatMap((g) => lessonsOn(g, today).map((l) => ({ l, g })))
        .sort((a, b) => String(a.l.start_time ?? a.l.time).localeCompare(String(b.l.start_time ?? b.l.time)))
    : [];
  const students = d ? distinctStudents(d.groups) : 0;
  const nextDay = d ? nextLessonDay(d.groups) : null;
  const rec = d?.record;

  return (
    <Screen
      subtitle={`${greeting()},`}
      title={user.first_name}
      right={<HeaderActions notices={unread} />}
      refreshing={q.refreshing}
      onRefresh={q.refresh}>
      {q.loading ? (
        <Loading />
      ) : q.error && !d ? (
        <ErrorBox message={q.error} onRetry={q.reload} />
      ) : d ? (
        <>
          <Tap onPress={() => router.push('/checkin')} accessibilityRole="button" accessibilityLabel={t('Kelib-ketish')}>
            <Glass strong style={styles.check}>
              <IconTile
                icon={rec ? 'arrived' : 'pin'}
                color={rec ? C.present : accent.deep}
                bg={rec ? C.presentSoft : accent.soft}
                size={44}
              />
              <View style={{ flex: 1 }}>
                <Text style={T.head}>
                  {!rec ? 'Kelganingizni belgilang' : rec.check_out ? 'Bugungi ish tugadi' : 'Siz markazdasiz'}
                </Text>
                <Text style={T.small}>
                  {!rec
                    ? 'Markazga yetib kelgach, bir bosishda belgilanadi'
                    : rec.check_out
                      ? `Keldingiz ${clock(rec.check_in)} · ketdingiz ${clock(rec.check_out)}`
                      : `Kelgan vaqt: ${clock(rec.check_in)}`}
                </Text>
              </View>
              <Icon name="chevronRight" size={15} color={C.ink3} />
            </Glass>
          </Tap>

          <SupportCard />
          <RatingCard />

          <View style={styles.stats}>
            <Stat style={{ flex: 1 }} icon="groups" label={t('Guruhlar')} value={d.groups.length} />
            <Stat style={{ flex: 1 }} icon="school" label={t('O‘quvchilar')} value={students} />
          </View>

          <Section title={t('Bugungi darslar')}>
            {lessons.length ? (
              <View style={{ gap: S.md }}>
                {lessons.map(({ l, g }) => {
                  const st = STATUS[((d.lessonStatus[String(l.id)] ?? d.status[String(g.id)]) as keyof typeof STATUS) ?? 'unmarked'] ?? STATUS.unmarked;
                  return (
                    <Tap
                      key={l.id}
                      onPress={() => router.push({ pathname: '/lesson/[id]', params: { id: String(l.id), groupId: String(g.id), date: today } })}
                      accessibilityRole="button"
                      accessibilityLabel={`${g.name}, davomat`}>
                      <Glass style={styles.lesson}>
                        <View style={[styles.time, { backgroundColor: accent.soft }]}>
                          <Text style={[styles.timeText, { color: accent.deep }]}>{(l.start_time ?? l.time ?? '').slice(0, 5) || '—'}</Text>
                        </View>
                        <View style={{ flex: 1, gap: 4 }}>
                          <Text style={T.head} numberOfLines={1}>
                            {g.name}
                          </Text>
                          <Text style={T.small} numberOfLines={1}>
                            {[timeRange(l.start_time ?? l.time, l.end_time), g.room?.name ? roomLabel(g.room.name) : '', `${g.student_count ?? 0} o‘quvchi`]
                              .filter(Boolean)
                              .join(' · ')}
                          </Text>
                          <View style={styles.pills}>
                            <Pill tone={st.tone} icon={st.icon} label={st.label} />
                            {branchName(f, g) ? <Pill tone="accent" icon="pin" label={branchName(f, g)} /> : null}
                          </View>
                        </View>
                        <Icon name="chevronRight" size={15} color={C.ink3} />
                      </Glass>
                    </Tap>
                  );
                })}
              </View>
            ) : (
              <Empty
                icon="calendar"
                title={t('Bugun dars yo‘q')}
                text={nextDay ? `Keyingi dars: ${relativeDay(nextDay).toLowerCase()}` : 'Jadvalda yaqin dars topilmadi'}
              />
            )}
          </Section>

          <StoriesRow />
          <LearnStrip />
          <NewsStrip items={d.news} />
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  check: { flexDirection: 'row', alignItems: 'center', gap: S.md, padding: S.lg },
  stats: { flexDirection: 'row', gap: S.md },
  lesson: { flexDirection: 'row', alignItems: 'center', gap: S.md, padding: S.lg },
  time: { width: 64, height: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  timeText: { fontSize: 18, fontWeight: '800', fontVariant: ['tabular-nums'], letterSpacing: -0.4 },
});
