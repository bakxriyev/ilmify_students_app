import { router } from 'expo-router';
import type { Teacher } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { MenuRow, ProfileScreen } from '@/features/shared/Profile';
import { Glass } from '@/ui/Glass';
import { Section } from '@/ui/kit';
import { S } from '@/ui/theme';
import { t } from '@/lib/i18n';
import { useFeatures } from '@/lib/lms';

export default function TeacherProfile() {
  const { user } = useAuth();
  const f = useFeatures();
  return (
    <ProfileScreen photoFolder="teachers" center={(user as Teacher | null)?.center?.name}>
      <Section title={t('Ish')}>
        <Glass style={{ paddingHorizontal: S.lg }}>
          {f?.support_booking ? <MenuRow icon="booking" title="Support bron" subtitle="So‘rovlar, jadval va kim kelgani" onPress={() => router.push('/support' as never)} /> : null}
          {f?.teacher_survey ? <MenuRow icon="star" title="Ustozlar reytingi" subtitle="Yulduzlaringiz, o‘rningiz va izohlar" onPress={() => router.push('/rating' as never)} /> : null}
          <MenuRow icon="pin" title={t('Kelib-ketish')} subtitle={t('Markazga kelganingizni belgilash')} onPress={() => router.push('/checkin')} last />
        </Glass>
      </Section>
    </ProfileScreen>
  );
}
