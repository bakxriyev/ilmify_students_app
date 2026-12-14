import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { money, monthTitle } from '@/lib/format';
import { useLoad } from '@/lib/use-load';
import { Glass } from '@/ui/Glass';
import { Empty, ErrorBox, Loading, MonthSwitcher, Row, Screen, Section } from '@/ui/kit';
import { C, R, S, T } from '@/ui/theme';
import { t } from '@/lib/i18n';

export default function Salary() {
  const { id, accent } = useMe();
  const [month, setMonth] = useState(() => {
    const n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), 1);
  });
  const q = useLoad(async () => {
    const visible = await api.salaryVisible();
    if (!visible) return { visible, salary: null };
    return { visible, salary: await api.salary(id, month) };
  }, [id, month.getTime()]);

  const s = q.data?.salary;
  const ratio = s && s.total_expected > 0 ? Math.min(1, s.total_payments / s.total_expected) : 0;

  return (
    <Screen title={t('Oylik')} refreshing={q.refreshing} onRefresh={q.refresh}>
      <MonthSwitcher date={month} onChange={setMonth} />
      {q.loading ? (
        <Loading />
      ) : q.error && !q.data ? (
        <ErrorBox message={q.error} onRetry={q.reload} />
      ) : q.data && !q.data.visible ? (
        <Empty icon="lock" title={t('Oylik ko‘rsatilmaydi')} text={t('O‘quv markazi oylik ma’lumotini ustozlarga ko‘rsatmaslikni tanlagan.')} />
      ) : s ? (
        <>
          <Glass strong style={styles.hero}>
            <Text style={T.small}>{monthTitle(month)} uchun hisoblangan</Text>
            <Text style={[T.num, { fontSize: 42, lineHeight: 48, color: accent.deep }]} numberOfLines={1} adjustsFontSizeToFit>
              {money(s.salary)}
              <Text style={{ fontSize: 20 }}> {t('so‘m')}</Text>
            </Text>
            <Text style={T.sub}>Tushgan to‘lovlarning {s.percentage}% ulushi</Text>

            <View style={styles.barWrap}>
              <View style={styles.bar}>
                <View style={[styles.fill, { width: `${Math.round(ratio * 100)}%`, backgroundColor: accent.tint }]} />
              </View>
              <View style={styles.barLabels}>
                <Text style={T.small}>Tushdi: {money(s.total_payments)}</Text>
                <Text style={T.small}>Kutilmoqda: {money(s.total_expected)}</Text>
              </View>
            </View>
          </Glass>

          <View style={styles.row}>
            <Glass style={styles.cell}>
              <Text style={[T.num, { fontSize: 26, color: C.present }]}>{s.paid_students}</Text>
              <Text style={T.small}>{t('to‘lagan')}</Text>
            </Glass>
            <Glass style={styles.cell}>
              <Text style={[T.num, { fontSize: 26, color: C.absent }]}>{s.unpaid_students}</Text>
              <Text style={T.small}>{t('to‘lamagan')}</Text>
            </Glass>
            <Glass style={styles.cell}>
              <Text style={[T.num, { fontSize: 26 }]}>{s.total_students}</Text>
              <Text style={T.small}>{t('jami')}</Text>
            </Glass>
          </View>

          {s.groups?.length ? (
            <Section title={t('Guruhlar bo‘yicha')}>
              <Glass style={{ paddingHorizontal: S.lg }}>
                {s.groups.map((g, i) => (
                  <Row
                    key={g.group_id}
                    last={i === s.groups.length - 1}
                    title={g.group_name}
                    subtitle={`${g.paid_students}/${g.total_students} to‘lagan · ${money(g.monthly_price)} so‘m/oy`}
                    right={
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={[T.num, { fontSize: 16 }]}>{money(g.total)}</Text>
                        <Text style={T.tiny}>/{money(g.expected)}</Text>
                      </View>
                    }
                  />
                ))}
              </Glass>
            </Section>
          ) : null}
        </>
      ) : (
        <Empty icon="money" title={t('Bu oy uchun ma’lumot yo‘q')} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { padding: S.xl, gap: 6 },
  barWrap: { marginTop: S.md, gap: 6 },
  bar: { height: 10, borderRadius: R.pill, backgroundColor: 'rgba(14,21,48,0.07)', overflow: 'hidden' },
  fill: { height: '100%', borderRadius: R.pill },
  barLabels: { flexDirection: 'row', justifyContent: 'space-between', gap: S.sm },
  row: { flexDirection: 'row', gap: S.sm },
  cell: { flex: 1, alignItems: 'center', paddingVertical: S.lg },
});
