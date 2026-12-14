import { useState } from 'react';
import { useMe } from '@/lib/auth';
import { PaymentsView } from '@/features/learner/views';
import { Screen } from '@/ui/kit';
import { useInTab } from '@/features/learn/shared';
import { t as tr } from '@/lib/i18n';

export default function StudentPayments() {
  const { id } = useMe();
  const [tick, setTick] = useState(0);
  const inTab = useInTab();
  return (
    <Screen back={!inTab} title={tr('To‘lovlar')} refreshing={false} onRefresh={() => setTick((t) => t + 1)}>
      <PaymentsView studentId={String(id)} tick={tick} />
    </Screen>
  );
}
