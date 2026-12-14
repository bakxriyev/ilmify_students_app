import { NativeTabs } from 'expo-router/native-tabs';
import { useAuth } from '@/lib/auth';
import { ICONS, type IconName } from '@/ui/Icon';
import { C } from '@/ui/theme';
import { t as tr } from '@/lib/i18n';

/**
 * The platform's own tab bar: Liquid Glass on iOS 26, Material 3 on Android.
 * Tabs are sections, never actions.
 */
export function RoleTabs({ tabs }: { tabs: { name: string; label: string; icon: IconName; hidden?: boolean }[]; base: string }) {
  const { accent } = useAuth();
  return (
    <NativeTabs
      tintColor={accent.tint}
      iconColor={{ default: C.ink3, selected: accent.tint }}
      labelStyle={{ default: { color: C.ink3 }, selected: { color: accent.deep } }}
      indicatorColor={accent.soft}
      minimizeBehavior="onScrollDown">
      {tabs.map((t) => (
        <NativeTabs.Trigger key={t.name} name={t.name} hidden={t.hidden}>
          <NativeTabs.Trigger.Label>{tr(t.label)}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={ICONS[t.icon].sf} md={ICONS[t.icon].md} />
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}
