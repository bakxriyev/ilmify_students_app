import { useState } from 'react';
import { RankingBoard } from '@/features/learner/Ranking';
import { Screen } from '@/ui/kit';
import { t } from '@/lib/i18n';

export default function RankingScreen() {
  const [pull, setPull] = useState({ n: 0, on: false });
  return (
    <Screen back title={t('Reyting')} subtitle={t('Uy vazifasi va darslarda yig‘ilgan ballar')} refreshing={pull.on} onRefresh={() => setPull((p) => ({ n: p.n + 1, on: true }))}>
      <RankingBoard pull={pull.n} onSettled={() => setPull((p) => (p.on ? { ...p, on: false } : p))} />
    </Screen>
  );
}
