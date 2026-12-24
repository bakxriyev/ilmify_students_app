/* "Reyting": the whole center, a branch or a group. Same as the site's components/app/ranking.tsx. */
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useAuth } from '@/lib/auth';
import { fileUrl } from '@/lib/api';
import { money } from '@/lib/format';
import { coinsApi, type RankRow, type RankScope, type Ranking } from '@/lib/lms';
import { useLoad } from '@/lib/use-load';
import { Chips } from '@/features/learn/shared';
import { Glass } from '@/ui/Glass';
import { Icon } from '@/ui/Icon';
import { Avatar, Empty, ErrorBox, Loading, Row, Segmented } from '@/ui/kit';
import { C, S, T } from '@/ui/theme';
import { t } from '@/lib/i18n';

const MEDAL = ['#E9A800', '#8E9BB0', '#C97B3D'];
const PALE = ['#F0C24D', '#B0BACA', '#D9A27A'];
const nameOf = (r: { first_name?: string; last_name?: string }) => [r.first_name, r.last_name].filter(Boolean).join(' ');

export function RankingBoard({ studentId, pull = 0, onSettled }: { studentId?: number | string; pull?: number; onSettled?: () => void }) {
  const { accent, role } = useAuth();
  // A parent looks at the child's place.
  const kid = role === 'parent';
  const [scope, setScope] = useState<RankScope>('all');
  const [branch, setBranch] = useState<number>();
  const [group, setGroup] = useState<number>();
  const q = useLoad(
    () => coinsApi.ranking({ scope, branch_id: scope === 'branch' ? branch : undefined, group_id: scope === 'group' ? group : undefined }, studentId),
    [scope, scope === 'branch' ? branch : scope === 'group' ? group : null, studentId, pull],
  );
  useEffect(() => {
    if (!q.loading) onSettled?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q.loading, pull]);
  // The old list stays, dimmed, until the chosen one arrives: the filters never jump.
  const [kept, setKept] = useState<{ who?: number | string; d: Ranking }>();
  if (q.data && q.data !== kept?.d) setKept({ who: studentId, d: q.data });
  const d = q.data ?? (kept && kept.who === studentId ? kept.d : undefined);

  if (!d) return q.error ? <ErrorBox message={q.error} onRetry={q.reload} /> : <Loading />;
  const scopes = [
    { key: 'all' as const, label: t('Umumiy') },
    ...(d.branches.length > 1 ? [{ key: 'branch' as const, label: t('Filial') }] : []),
    { key: 'group' as const, label: t('Guruh') },
  ];
  const scored = d.items.filter((r) => r.score > 0);
  const top = scored.length >= 3 ? scored.slice(0, 3) : [];
  const rest = d.items.slice(top.length);
  return (
    <View style={{ gap: S.lg }}>
      <View style={{ gap: S.sm }}>
        <Segmented value={scope} onChange={setScope} items={scopes} />
        {scope === 'branch' && d.branches.length > 1 ? (
          <Chips value={branch ?? (d.scope === 'branch' ? d.branch_id : null) ?? d.branches.find((b) => b.mine)?.id ?? null} onChange={setBranch} items={d.branches.map((b) => ({ key: b.id, label: b.name }))} />
        ) : null}
        {scope === 'group' && d.groups.length > 1 ? (
          <Chips value={group ?? (d.scope === 'group' ? d.group_id : null) ?? d.groups[0].id} onChange={setGroup} items={d.groups.map((g) => ({ key: g.id, label: g.name }))} />
        ) : null}
      </View>
      {q.error ? <ErrorBox message={q.error} onRetry={q.reload} /> : null}
      <View style={{ gap: S.lg, opacity: q.loading ? 0.5 : 1 }} pointerEvents={q.loading ? 'none' : 'auto'}>
        {d.me ? (
          <Glass strong style={styles.mine}>
            <Icon name="trophy" size={26} color={accent.deep} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.mineTitle}>{d.me.place ? t(kid ? '{n}-o‘rinda' : '{n}-o‘rindasiz', { n: d.me.place }) : d.me.listed ? t(kid ? 'Hali o‘rni yo‘q' : 'Hali o‘rningiz yo‘q') : t(kid ? 'Bu ro‘yxatda yo‘q' : 'Bu ro‘yxatda siz yo‘qsiz')}</Text>
              <Text style={T.small}>{d.me.place ? t('{n} o‘quvchi orasida', { n: d.total }) : d.me.listed ? t(kid ? 'Birinchi balli bilan ro‘yxatga kiradi' : 'Birinchi ballingiz bilan ro‘yxatga kirasiz') : t('{n} o‘quvchi', { n: d.total })}</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={[T.num, { fontSize: 24, lineHeight: 28 }]}>{money(d.me.score)}</Text>
              <Text style={T.small}>{t('ball')}</Text>
            </View>
          </Glass>
        ) : null}
        {top.length ? <Podium top={top} /> : null}
        {rest.length ? (
          <Glass style={{ paddingHorizontal: S.lg }}>
            {rest.map((r, i) => (
              <Line key={r.student_id} r={r} last={i === rest.length - 1} />
            ))}
          </Glass>
        ) : d.items.length ? null : (
          <Empty icon="trophy" title={scope === 'group' ? t('Guruhda o‘quvchi yo‘q') : t('Reyting hali bo‘sh')} text={t('Vazifalarni bajarib ball to‘plang — ro‘yxatda birinchi bo‘lib chiqasiz.')} />
        )}
        {d.me?.listed && d.me.student_id && !d.items.some((r) => r.me) ? (
          <Glass strong style={{ paddingHorizontal: S.lg }}>
            <Line r={d.me as RankRow} last />
          </Glass>
        ) : null}
      </View>
    </View>
  );
}

function Line({ r, last }: { r: RankRow; last: boolean }) {
  const { accent, role } = useAuth();
  const you = role === 'parent' ? t('farzandingiz') : t('siz');
  return (
    <Row
      last={last}
      left={
        <View style={styles.left}>
          <Text style={[styles.place, !!r.place && r.place <= 3 && { color: MEDAL[r.place - 1] }]}>{r.place ?? '–'}</Text>
          <Avatar uri={fileUrl(r.photo, 'students')} person={r} size={40} />
        </View>
      }
      title={r.me ? `${nameOf(r)} (${you})` : nameOf(r)}
      titleStyle={r.me ? { color: accent.deep } : undefined}
      subtitle={r.group || undefined}
      right={<Text style={[T.num, { fontSize: 17 }]}>{money(r.score)}</Text>}
    />
  );
}

/** The first three: the winner in the middle, higher than the others. */
function Podium({ top }: { top: RankRow[] }) {
  const you = useAuth().role === 'parent' ? t('farzandingiz') : t('siz');
  const high = [100, 76, 62];
  return (
    <View style={styles.podium} accessibilityLabel={t('Birinchi uchtalik')}>
      {[1, 0, 2].map((i) => {
        const r = top[i];
        const place = r.place ?? i + 1;
        const m = Math.min(place, 3) - 1;
        return (
          <View key={r.student_id} style={styles.step} accessible accessibilityLabel={`${place}. ${nameOf(r)}, ${money(r.score)} ${t('ball')}`}>
            <View style={[styles.ring, { borderColor: MEDAL[m] }]}>
              <Avatar uri={fileUrl(r.photo, 'students')} person={r} size={i === 0 ? 72 : 56} />
            </View>
            <Text style={styles.name} numberOfLines={1}>{nameOf(r)}</Text>
            <Text style={[T.small, { textAlign: 'center' }]} numberOfLines={1}>{r.me ? you : r.group}</Text>
            <LinearGradient colors={[MEDAL[m], PALE[m]]} style={[styles.block, { height: high[i] }]}>
              <Text style={styles.blockPlace}>{place}</Text>
              <Text style={styles.blockScore}>{money(r.score)}</Text>
            </LinearGradient>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  mine: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingHorizontal: S.lg, paddingVertical: 14 },
  mineTitle: { fontSize: 16, fontWeight: '700', color: C.ink },
  left: { flexDirection: 'row', alignItems: 'center', gap: S.sm },
  place: { width: 30, textAlign: 'center', fontSize: 15, fontWeight: '800', color: C.ink3, fontVariant: ['tabular-nums'] },
  podium: { flexDirection: 'row', alignItems: 'flex-end', gap: S.sm, paddingTop: S.sm },
  step: { flex: 1, minWidth: 0, alignItems: 'center' },
  ring: { borderWidth: 3, borderRadius: 999, padding: 2, backgroundColor: '#fff' },
  name: { marginTop: S.sm, fontSize: 14, fontWeight: '700', color: C.ink, textAlign: 'center' },
  block: { alignSelf: 'stretch', alignItems: 'center', marginTop: S.sm, paddingTop: 8, borderTopLeftRadius: 16, borderTopRightRadius: 16 },
  blockPlace: { color: '#fff', fontSize: 22, lineHeight: 24, fontWeight: '800', fontVariant: ['tabular-nums'] },
  blockScore: { color: '#fff', fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
