import { RoleTabs } from '@/features/shared/RoleTabs';

export default function TeacherTabs() {
  return (
    <RoleTabs
      base="teacher"
      tabs={[
        { name: 'today', label: 'Bugun', icon: 'home' },
        { name: 'groups', label: 'Guruhlar', icon: 'groups' },
        { name: 'salary', label: 'Oylik', icon: 'money' },
        { name: 'profile', label: 'Profil', icon: 'person' },
      ]}
    />
  );
}
