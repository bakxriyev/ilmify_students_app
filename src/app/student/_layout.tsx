import { useFeaturesOnce } from '@/lib/lms';
import { setLang, t } from '@/lib/i18n';
import { RoleTabs } from '@/features/shared/RoleTabs';

/** Darslar and Coin join the bar when the center switches them on; To‘lovlar then opens from the home card. */
export default function StudentTabs() {
  const { f, ready } = useFeaturesOnce();
  // Native tabs keep a tab once drawn, so the bar waits for the center's switches.
  if (!ready) return null;
  // Set before the first screen draws, so every t() on the way down reads the right language.
  setLang(f?.english_ui ? 'en' : 'uz');
  const units = f?.homework_mode === 'units';
  const coins = !!f?.coins;
  return (
    <RoleTabs
      base="student"
      tabs={[
        { name: 'home', label: t('Asosiy'), icon: 'home' },
        { name: 'learn', label: t('Darslar'), icon: 'layers', hidden: !units },
        { name: 'market', label: t('Coin'), icon: 'coin', hidden: !coins },
        { name: 'attendance', label: f && f.homework_mode !== 'off' ? t('Jurnal') : t('Davomat'), icon: 'calendar' },
        { name: 'payments', label: t('To‘lovlar'), icon: 'wallet', hidden: units && coins },
        { name: 'profile', label: t('Profil'), icon: 'person' },
      ]}
    />
  );
}
