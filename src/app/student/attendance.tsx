import { useState } from 'react';
import { useFeatures } from '@/lib/lms';
import { api } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { useLoad } from '@/lib/use-load';
import { AttendanceView } from '@/features/learner/views';
import { LearnerMocks } from '@/features/exams/Exams';
import { ErrorBox, Loading, Screen } from '@/ui/kit';
import { t } from '@/lib/i18n';

/** Davomat and uy ishi in one grid; the ✓ / % switch in its corner swaps between them. */
export default function StudentAttendance() {
  const { id } = useMe();
  const [tick, setTick] = useState(0);
  const f = useFeatures();
  const hw = !!f && f.homework_mode !== 'off';
  const q = useLoad(() => api.student(id), [id]);
  return (
    <Screen
      title={hw ? t('Jurnal') : t('Davomat')}
      refreshing={q.refreshing}
      onRefresh={() => {
        setTick((n) => n + 1);
        q.refresh();
      }}>
      {q.loading ? (
        <Loading />
      ) : q.error && !q.data ? (
        <ErrorBox message={q.error} onRetry={q.reload} />
      ) : q.data ? (
        <AttendanceView student={q.data} tick={tick} />
      ) : null}
      {f?.cd_mock ? <LearnerMocks tick={tick} /> : null}
    </Screen>
  );
}
