import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { api } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { money, monthTitle } from '@/lib/format';
import { useLoad } from '@/lib/use-load';
import { Glass } from '@/ui/Glass';
import { Empty, ErrorBox, Loading, MonthSwitcher, Screen } from '@/ui/kit';
import { S, T } from '@/ui/theme';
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

  // Only the salary itself: the percentage and who paid stay with the administration.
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
        <Glass strong style={styles.hero}>
          <Text style={T.small}>{monthTitle(month)}</Text>
          <Text style={[T.num, { fontSize: 44, lineHeight: 50, color: accent.deep }]} numberOfLines={1} adjustsFontSizeToFit>
            {money(s.salary)}
            <Text style={{ fontSize: 20 }}> {t('so‘m')}</Text>
          </Text>
          <Text style={T.sub}>{t('Oylik')}</Text>
        </Glass>
      ) : (
        <Empty icon="money" title={t('Bu oy uchun ma’lumot yo‘q')} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { padding: S.xl, gap: 6 },
});
