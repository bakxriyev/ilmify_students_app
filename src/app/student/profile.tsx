import { router } from 'expo-router';
import { useAuth } from '@/lib/auth';
import type { Student } from '@/lib/api';
import { MenuRow, ProfileScreen } from '@/features/shared/Profile';
import { Glass } from '@/ui/Glass';
import { Section } from '@/ui/kit';
import { S } from '@/ui/theme';
import { t } from '@/lib/i18n';
import { api } from '@/lib/api';
import { hasSpeaking, useFeatures } from '@/lib/lms';
import { useLoad } from '@/lib/use-load';
import { GroupsCard } from '@/features/learner/views';

export default function StudentProfile() {
  const { user } = useAuth();
  const s = user as Student | null;
  const f = useFeatures();
  const me = useLoad(() => (s?.id ? api.student(s.id) : Promise.resolve(null)), [s?.id], 5 * 60_000);
  return (
    <ProfileScreen photoFolder="students" center={s?.center?.name}>
      {me.data ? <GroupsCard student={me.data} /> : null}
      {f?.support_booking || f?.referral ? (
        <Section>
          <Glass style={{ paddingHorizontal: S.lg }}>
            {f.support_booking ? <MenuRow icon="booking" service="support" title={t('Support bron')} subtitle={t('Bo‘sh vaqtni o‘zingiz tanlaysiz')} onPress={() => router.push('/support' as never)} last={!f.referral} /> : null}
            {f.referral ? <MenuRow icon="invite" service="referral" title={t('Do‘stni taklif qilish')} subtitle={t('Havola, do‘stlaringiz holati va mukofotlar')} onPress={() => router.push('/referral' as never)} last /> : null}
          </Glass>
        </Section>
      ) : null}
      <Section title={t('Yutuqlar')}>
        <Glass style={{ paddingHorizontal: S.lg }}>
          {f?.cd_mock ? <MenuRow icon="quiz" service="mock" title="IELTS mock" subtitle={t('Yozilish, natijalar va xatolar')} onPress={() => router.push('/exams')} /> : null}
          {hasSpeaking(f) ? <MenuRow icon="mic" service="speaking" title={t('Speaking xonalari')} subtitle={t('Tasodifiy sherik bilan 15 daqiqa')} onPress={() => router.push('/speaking' as never)} /> : null}
          <MenuRow icon="map" service="map" title={t('Jonli xarita')} subtitle={t('Guruhdoshlaringiz qorli xaritada')} onPress={() => router.push('/live-map' as never)} />
          <MenuRow icon="trophy" service="ranking" title={t('Reyting')} subtitle={t('Tangalar, ball va o‘rningiz')} onPress={() => router.push('/ranking')} last />
        </Glass>
      </Section>
    </ProfileScreen>
  );
}
