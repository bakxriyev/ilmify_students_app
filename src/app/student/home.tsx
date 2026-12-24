import { router } from 'expo-router';
import { api } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { greeting } from '@/lib/format';
import { useLoad } from '@/lib/use-load';
import { loadOverview, OverviewBlocks } from '@/features/learner/views';
import { NewsStrip } from '@/features/shared/NewsStrip';
import { StoriesRow } from '@/features/shared/Stories';
import { LearnStrip } from '@/features/learn/shared';
import { SurveyCard } from '@/features/survey/shared';
import { StudentTiles } from '@/features/support/shared';
import { feedApi, loadStories } from '@/lib/feed';
import { useUnread } from '@/features/shared/notices';
import { HeaderActions } from '@/features/chat/HeaderActions';
import { Loading, ErrorBox, Screen } from '@/ui/kit';

export default function StudentHome() {
  const { id, user, setUser } = useMe();
  const unread = useUnread();
  const q = useLoad(async () => {
    const [student, news] = await Promise.all([api.student(id), feedApi.news().catch(() => []), loadStories()]);
    setUser(student);
    return { student, overview: await loadOverview(student), news };
  }, [id]);

  return (
    <Screen
      subtitle={`${greeting()},`}
      title={user.first_name}
      right={<HeaderActions notices={unread} />}
      refreshing={q.refreshing}
      onRefresh={q.refresh}>
      {q.loading ? (
        <Loading />
      ) : q.error && !q.data ? (
        <ErrorBox message={q.error} onRetry={q.reload} />
      ) : q.data ? (
        <>
          <StoriesRow />
          <SurveyCard />
          <StudentTiles />
          <LearnStrip />
          <OverviewBlocks
            student={q.data.student}
            data={q.data.overview}
            loading={false}
            error={null}
            onRetry={q.reload}
            paymentsHref={() => router.push('/payments' as never)}
          />
          <NewsStrip items={q.data.news} />
        </>
      ) : null}
    </Screen>
  );
}
