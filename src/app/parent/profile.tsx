import { router } from 'expo-router';
import { fileUrl } from '@/lib/api';
import { fullName } from '@/lib/format';
import { useChild } from '@/features/parent/child-context';
import { MenuRow, ProfileScreen } from '@/features/shared/Profile';
import { useFeatures } from '@/lib/lms';
import { Glass } from '@/ui/Glass';
import { Icon } from '@/ui/Icon';
import { Avatar, Row, Section } from '@/ui/kit';
import { C, S } from '@/ui/theme';
import { t } from '@/lib/i18n';

export default function ParentProfile() {
  const { kids, select } = useChild();
  const f = useFeatures();
  return (
    <ProfileScreen photoFolder="parents">
      {kids.length ? (
        <Section title={t('Farzandlarim')}>
          <Glass style={{ paddingHorizontal: S.lg }}>
            {kids.map((k, i) => (
              <Row
                key={k.id}
                last={i === kids.length - 1}
                onPress={() => {
                  select(String(k.id));
                  router.navigate('/parent/kids');
                }}
                left={<Avatar uri={fileUrl(k.photo, 'students')} person={k} size={40} />}
                title={fullName(k)}
                subtitle={(k.group_students ?? []).filter((g) => !g.left_date).map((g) => g.group?.name).filter(Boolean).join(', ') || undefined}
                right={<Icon name="chevronRight" size={15} color={C.ink3} />}
              />
            ))}
          </Glass>
        </Section>
      ) : null}
      {f?.cd_mock ? (
        <Section title={t('Imtihonlar')}>
          <Glass style={{ paddingHorizontal: S.lg }}>
            <MenuRow icon="quiz" service="mock" title="IELTS mock" subtitle={t('Farzandingizni yozish va natijalarini ko‘rish')} onPress={() => router.push('/exams')} last />
          </Glass>
        </Section>
      ) : null}
    </ProfileScreen>
  );
}
