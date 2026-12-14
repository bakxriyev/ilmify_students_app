import { useState } from 'react';
import { PaymentsView } from '@/features/learner/views';
import { ChildPicker } from '@/features/parent/ChildPicker';
import { useChild } from '@/features/parent/child-context';
import { Empty, ErrorBox, Loading, Screen } from '@/ui/kit';
import { useInTab } from '@/features/learn/shared';
import { t as tr } from '@/lib/i18n';

export default function ParentPayments() {
  const { child, loading, error, reload, kids } = useChild();
  const [tick, setTick] = useState(0);
  const inTab = useInTab();
  return (
    <Screen
      back={!inTab}
      title={tr('To‘lovlar')}
      subtitle={child && kids.length < 2 ? child.first_name : undefined}
      refreshing={false}
      onRefresh={() => setTick((t) => t + 1)}>
      {loading && !kids.length ? (
        <Loading />
      ) : error && !kids.length ? (
        <ErrorBox message={error} onRetry={reload} />
      ) : child ? (
        <>
          <ChildPicker />
          <PaymentsView key={child.id} studentId={String(child.id)} tick={tick} name={child.first_name} />
        </>
      ) : (
        <Empty icon="family" title={tr('Farzand biriktirilmagan')} />
      )}
    </Screen>
  );
}
