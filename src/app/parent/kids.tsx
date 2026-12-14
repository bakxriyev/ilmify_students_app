import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { api, fileUrl } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { fullName, greeting } from '@/lib/format';
import { useLoad } from '@/lib/use-load';
import { loadOverview, OverviewBlocks } from '@/features/learner/views';
import { activeLinks } from '@/features/learner/logic';
import { ChildPicker } from '@/features/parent/ChildPicker';
import { useChild } from '@/features/parent/child-context';
import { NewsStrip } from '@/features/shared/NewsStrip';
import { StoriesRow } from '@/features/shared/Stories';
import { LearnStrip } from '@/features/learn/shared';
import { loadStories } from '@/lib/feed';
import { useUnread } from '@/features/shared/notices';
import { Glass } from '@/ui/Glass';
import { Avatar, Empty, ErrorBox, IconButton, Loading, Screen } from '@/ui/kit';
import { S, T } from '@/ui/theme';
import { t } from '@/lib/i18n';

export default function Kids() {
  const { user } = useMe();
  const unread = useUnread();
  const { kids, child, loading, error, reload } = useChild();
  const q = useLoad(
    async () => (child ? { overview: await loadOverview(child), news: (await Promise.all([api.news(), loadStories()]))[0] } : undefined),
    [child?.id],
  );
  const groups = child ? activeLinks(child).map((l) => l.group?.name).filter(Boolean).join(', ') : '';

  return (
    <Screen
      subtitle={`${greeting()},`}
      title={user.first_name}
      right={<IconButton icon="bell" label={t('Bildirishnomalar')} badge={unread} onPress={() => router.push('/notifications')} />}
      refreshing={q.refreshing}
      onRefresh={() => {
        reload();
        q.refresh();
      }}>
      {loading && !kids.length ? (
        <Loading />
      ) : error && !kids.length ? (
        <ErrorBox message={error} onRetry={reload} />
      ) : !child ? (
        <Empty icon="family" title={t('Farzand biriktirilmagan')} text={t('O‘quv markazi administratori farzandingizni hisobingizga bog‘lagach, shu yerda ko‘rinadi.')} />
      ) : (
        <>
          <ChildPicker />
          <Glass style={styles.child}>
            <Avatar uri={fileUrl(child.photo, 'students')} person={child} size={52} />
            <View style={{ flex: 1 }}>
              <Text style={T.title} numberOfLines={1}>{fullName(child)}</Text>
              <Text style={T.small} numberOfLines={2}>{groups || ((child.group_students ?? []).length ? 'Hozir guruhda emas' : 'Guruhga hali qo‘shilmagan')}</Text>
            </View>
          </Glass>
          <OverviewBlocks
            student={child}
            data={q.data?.overview}
            loading={q.loading}
            error={q.error}
            onRetry={q.reload}
            paymentsHref={() => router.push('/payments' as never)}
          />
          {q.data ? <StoriesRow /> : null}
          {q.data ? <LearnStrip /> : null}
          {q.data ? <NewsStrip items={q.data.news} /> : null}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  child: { flexDirection: 'row', alignItems: 'center', gap: S.md, padding: S.lg },
});
