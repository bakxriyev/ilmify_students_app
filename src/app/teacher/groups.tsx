import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { useMe } from '@/lib/auth';
import { money, parityLabel, roomLabel } from '@/lib/format';
import { branchName, useFeatures } from '@/lib/lms';
import { useLoad } from '@/lib/use-load';
import { loadGroups, usualTime } from '@/features/teacher/data';
import { Glass } from '@/ui/Glass';
import { Icon } from '@/ui/Icon';
import { Empty, ErrorBox, Loading, Pill, Screen, Tap } from '@/ui/kit';
import { C, S, T } from '@/ui/theme';
import { t } from '@/lib/i18n';

export default function TeacherGroups() {
  const { id, accent } = useMe();
  const q = useLoad(() => loadGroups(id), [id]);
  const f = useFeatures();
  const groups = q.data ?? [];

  return (
    <Screen title={t('Guruhlar')} subtitle={groups.length ? `${groups.length} ta faol guruh` : undefined} refreshing={q.refreshing} onRefresh={q.refresh}>
      {q.loading ? (
        <Loading />
      ) : q.error && !q.data ? (
        <ErrorBox message={q.error} onRetry={q.reload} />
      ) : groups.length ? (
        groups.map((g) => {
          const sched = [parityLabel(g.parity), usualTime(g)].filter(Boolean).join(' · ');
          return (
            <Tap
              key={g.id}
              onPress={() => router.push({ pathname: '/group/[id]', params: { id: String(g.id), name: g.name } })}
              accessibilityRole="button"
              accessibilityLabel={g.name}>
              <Glass style={styles.card}>
                <View style={styles.top}>
                  <View style={[styles.mark, { backgroundColor: g.role === 'main' ? accent.tint : accent.soft }]}>
                    <Text style={[styles.markText, { color: g.role === 'main' ? '#fff' : accent.deep }]}>
                      {g.name.trim().slice(0, 2).toUpperCase()}
                    </Text>
                  </View>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={T.head} numberOfLines={2}>
                      {g.name}
                    </Text>
                    <View style={styles.pills}>
                      {branchName(f, g) ? <Pill tone="accent" icon="pin" label={branchName(f, g)} /> : null}
                      <Pill tone="none" label={g.role === 'main' ? 'Asosiy ustoz' : 'Yordamchi ustoz'} />
                    </View>
                  </View>
                  <Icon name="chevronRight" size={15} color={C.ink3} />
                </View>
                <View style={styles.meta}>
                  <Meta icon="school" text={`${g.student_count ?? 0} o‘quvchi`} />
                  {sched ? <Meta icon="clock" text={sched} /> : null}
                  {g.room?.name ? <Meta icon="door" text={roomLabel(g.room.name)} /> : null}
                  {g.monthly_price ? <Meta icon="money" text={`${money(g.monthly_price)} so‘m/oy`} /> : null}
                </View>
              </Glass>
            </Tap>
          );
        })
      ) : (
        <Empty icon="groups" title={t('Sizga guruh biriktirilmagan')} text={t('Administrator guruhga qo‘shgach, shu yerda ko‘rinadi.')} />
      )}
    </Screen>
  );
}

function Meta({ icon, text }: { icon: 'school' | 'clock' | 'door' | 'money'; text: string }) {
  return (
    <View style={styles.metaItem}>
      <Icon name={icon} size={14} color={C.ink3} />
      <Text style={T.small}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  card: { padding: S.lg, gap: S.md },
  top: { flexDirection: 'row', alignItems: 'center', gap: S.md },
  mark: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  markText: { fontSize: 17, fontWeight: '800', letterSpacing: -0.3 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', columnGap: S.lg, rowGap: 6 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
});
