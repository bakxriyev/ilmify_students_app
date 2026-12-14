import { router } from 'expo-router';
import { useAuth } from '@/lib/auth';
import type { Student } from '@/lib/api';
import { MenuRow, ProfileScreen } from '@/features/shared/Profile';
import { Glass } from '@/ui/Glass';
import { Section } from '@/ui/kit';
import { S } from '@/ui/theme';
import { t } from '@/lib/i18n';
import { useFeatures } from '@/lib/lms';

export default function StudentProfile() {
  const { user } = useAuth();
  const s = user as Student | null;
  const f = useFeatures();
  return (
    <ProfileScreen photoFolder="students" center={s?.center?.name}>
      <Section title={t('Yutuqlar')}>
        <Glass style={{ paddingHorizontal: S.lg }}>
          {f?.cd_mock ? <MenuRow icon="quiz" title="IELTS mock" subtitle={t('Yozilish, natijalar va xatolar')} onPress={() => router.push('/exams')} /> : null}
          <MenuRow icon="trophy" title={t('Reyting')} subtitle={t('Tangalar, ball va o‘rningiz')} onPress={() => router.push('/ranking')} last />
        </Glass>
      </Section>
    </ProfileScreen>
  );
}
