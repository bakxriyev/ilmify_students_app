import { StyleSheet, Text, View } from 'react-native';
import { api, fileUrl, type Student } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { fullName, money } from '@/lib/format';
import { useLoad } from '@/lib/use-load';
import { activeLinks } from '@/features/learner/logic';
import { Glass } from '@/ui/Glass';
import { Icon } from '@/ui/Icon';
import { Avatar, Empty, ErrorBox, Loading, Row, Screen, Section } from '@/ui/kit';
import { C, S, T } from '@/ui/theme';
import { t } from '@/lib/i18n';

interface Ranked {
  id: string;
  scores: number;
  coins: number;
  student: Student;
}

const MEDAL = ['#F5B301', '#A7B1C2', '#D9894A'];

export default function Ranking() {
  const { id, accent } = useMe();
  const q = useLoad(async () => {
    const [mine, board] = await Promise.all([api.coins(id).catch(() => null), api.leaderboard().catch(() => [])]);
    const top = board.slice(0, 20);
    const people = await Promise.all(
      top.map((r) =>
        api
          .student(String(r.student_id))
          .then((student) => ({ id: String(r.student_id), scores: Number(r.scores) || 0, coins: Number(r.coins) || 0, student }))
          .catch(() => null),
      ),
    );
    const ranked = (people.filter(Boolean) as Ranked[]).sort((a, b) => b.scores - a.scores);
    return { mine, ranked };
  }, [id]);

  const myPlace = q.data ? q.data.ranked.findIndex((r) => r.id === String(id)) : -1;

  return (
    <Screen back title={t('Reyting')} refreshing={q.refreshing} onRefresh={q.refresh}>
      {q.loading ? (
        <Loading />
      ) : q.error && !q.data ? (
        <ErrorBox message={q.error} onRetry={q.reload} />
      ) : q.data ? (
        <>
          <View style={styles.mine}>
            <Glass style={styles.mineCell}>
              <Icon name="coin" size={22} color="#E0A100" />
              <Text style={[T.num, { fontSize: 30, lineHeight: 34 }]}>{money(q.data.mine?.coins ?? 0)}</Text>
              <Text style={T.small}>{t('Tangalar')}</Text>
            </Glass>
            <Glass style={styles.mineCell}>
              <Icon name="trend" size={22} color={accent.tint} />
              <Text style={[T.num, { fontSize: 30, lineHeight: 34 }]}>{money(q.data.mine?.scores ?? 0)}</Text>
              <Text style={T.small}>{t('Ball')}</Text>
            </Glass>
            <Glass style={styles.mineCell}>
              <Icon name="trophy" size={22} color={C.present} />
              <Text style={[T.num, { fontSize: 30, lineHeight: 34 }]}>{myPlace >= 0 ? myPlace + 1 : '—'}</Text>
              <Text style={T.small}>{t('O‘rin')}</Text>
            </Glass>
          </View>

          <Section title={t('Eng faol o‘quvchilar')}>
            {q.data.ranked.length ? (
              <Glass style={{ paddingHorizontal: S.lg }}>
                {q.data.ranked.map((r, i) => {
                  const me = r.id === String(id);
                  return (
                    <Row
                      key={r.id}
                      last={i === q.data!.ranked.length - 1}
                      left={
                        <View style={styles.left}>
                          <Text style={[styles.place, i < 3 && { color: MEDAL[i] }]}>{i + 1}</Text>
                          <Avatar uri={fileUrl(r.student.photo, 'students')} person={r.student} size={40} />
                        </View>
                      }
                      title={me ? `${fullName(r.student)} (${t('siz')})` : fullName(r.student)}
                      titleStyle={me ? { color: accent.deep } : undefined}
                      subtitle={activeLinks(r.student)[0]?.group?.name ?? undefined}
                      right={<Text style={[T.num, { fontSize: 17 }]}>{money(r.scores)}</Text>}
                    />
                  );
                })}
              </Glass>
            ) : (
              <Empty icon="trophy" title={t('Reyting hali bo‘sh')} text={t('Vazifalarni bajarib ball to‘plang — ro‘yxatda birinchi bo‘lib chiqasiz.')} />
            )}
          </Section>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  mine: { flexDirection: 'row', gap: S.sm },
  mineCell: { flex: 1, alignItems: 'center', paddingVertical: S.lg, gap: 2 },
  left: { flexDirection: 'row', alignItems: 'center', gap: S.sm },
  place: { width: 22, textAlign: 'center', fontSize: 16, fontWeight: '800', color: C.ink3, fontVariant: ['tabular-nums'] },
});
