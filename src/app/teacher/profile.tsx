import { router } from 'expo-router';
import type { Teacher } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { MenuRow, ProfileScreen } from '@/features/shared/Profile';
import { Glass } from '@/ui/Glass';
import { Section } from '@/ui/kit';
import { S } from '@/ui/theme';
import { t } from '@/lib/i18n';

export default function TeacherProfile() {
  const { user } = useAuth();
  return (
    <ProfileScreen photoFolder="teachers" center={(user as Teacher | null)?.center?.name}>
      <Section title={t('Ish')}>
        <Glass style={{ paddingHorizontal: S.lg }}>
          <MenuRow icon="pin" title={t('Kelib-ketish')} subtitle={t('Markazga kelganingizni belgilash')} onPress={() => router.push('/checkin')} last />
        </Glass>
      </Section>
    </ProfileScreen>
  );
}
