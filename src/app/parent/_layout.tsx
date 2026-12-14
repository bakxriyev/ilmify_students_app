import { useFeaturesOnce } from '@/lib/lms';
import { RoleTabs } from '@/features/shared/RoleTabs';

/** Darslar and Coin join the bar when the center switches them on; To‘lovlar then opens from the child's card. */
export default function ParentTabs() {
  const { f, ready } = useFeaturesOnce();
  // Native tabs keep a tab once drawn, so the bar waits for the center's switches.
  if (!ready) return null;
  const units = f?.homework_mode === 'units';
  const coins = !!f?.coins;
  return (
    <RoleTabs
      base="parent"
      tabs={[
        { name: 'kids', label: 'Farzandim', icon: 'family' },
        { name: 'learn', label: 'Darslar', icon: 'layers', hidden: !units },
        { name: 'market', label: 'Coin', icon: 'coin', hidden: !coins },
        { name: 'attendance', label: f && f.homework_mode !== 'off' ? 'Jurnal' : 'Davomat', icon: 'calendar' },
        { name: 'payments', label: 'To‘lovlar', icon: 'wallet', hidden: units && coins },
        { name: 'profile', label: 'Profil', icon: 'person' },
      ]}
    />
  );
}
