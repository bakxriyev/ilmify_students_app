import { useState } from 'react';
import { useFeatures } from '@/lib/lms';
import { AttendanceView } from '@/features/learner/views';
import { LearnerMocks } from '@/features/exams/Exams';
import { ChildPicker } from '@/features/parent/ChildPicker';
import { useChild } from '@/features/parent/child-context';
import { Empty, ErrorBox, Loading, Screen } from '@/ui/kit';
import { t as tr } from '@/lib/i18n';

export default function ParentAttendance() {
  const { child, loading, error, reload, kids } = useChild();
  const [tick, setTick] = useState(0);
  const f = useFeatures();
  const hw = !!f && f.homework_mode !== 'off';
  return (
    <Screen
      title={hw ? tr('Jurnal') : tr('Davomat')}
      subtitle={child && kids.length < 2 ? child.first_name : undefined}
      refreshing={false}
      onRefresh={() => {
        reload();
        setTick((t) => t + 1);
      }}>
      {loading && !kids.length ? (
        <Loading />
      ) : error && !kids.length ? (
        <ErrorBox message={error} onRetry={reload} />
      ) : child ? (
        <>
          <ChildPicker />
          <AttendanceView key={child.id} student={child} tick={tick} />
          {f?.cd_mock ? <LearnerMocks key={`m${child.id}`} studentId={child.id} tick={tick} /> : null}
        </>
      ) : (
        <Empty icon="family" title={tr('Farzand biriktirilmagan')} />
      )}
    </Screen>
  );
}
