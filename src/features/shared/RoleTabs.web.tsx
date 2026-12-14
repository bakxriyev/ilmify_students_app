import { TabList, TabSlot, Tabs, TabTrigger, type TabListProps, type TabTriggerSlotProps } from 'expo-router/ui';
import { Pressable, StyleSheet, Text, View, type PressableProps } from 'react-native';
import { useAuth } from '@/lib/auth';
import { Glass } from '@/ui/Glass';
import { Icon, type IconName } from '@/ui/Icon';
import { C } from '@/ui/theme';
import { t as tr } from '@/lib/i18n';

/** Web preview only: a floating glass tab bar at the bottom, like the native one. */
export function RoleTabs({ tabs, base }: { tabs: { name: string; label: string; icon: IconName; hidden?: boolean }[]; base: string }) {
  return (
    <Tabs>
      <TabSlot style={{ flex: 1 }} />
      <TabList asChild>
        <Bar>
          {tabs.filter((t) => !t.hidden).map((t) => (
            <TabTrigger key={t.name} name={t.name} href={`/${base}/${t.name}` as never} asChild>
              <TabButton icon={t.icon} label={t.label} />
            </TabTrigger>
          ))}
        </Bar>
      </TabList>
    </Tabs>
  );
}

/** TabList must see the triggers as its direct children; the glass wraps them here. */
function Bar({ children, style, ...rest }: TabListProps) {
  return (
    <View {...rest} style={styles.wrap} pointerEvents="box-none">
      <Glass radius={30} strong style={styles.bar}>
        {children}
      </Glass>
    </View>
  );
}

function TabButton({ icon, label, isFocused, ...props }: TabTriggerSlotProps & { icon: IconName; label: string }) {
  const { accent } = useAuth();
  return (
    <Pressable {...(props as PressableProps)} style={styles.item} role="tab" aria-selected={!!isFocused}>
      <View style={[styles.pill, isFocused && { backgroundColor: accent.soft }]}>
        <Icon name={icon} size={21} color={isFocused ? accent.tint : C.ink3} />
      </View>
      <Text style={[styles.label, { color: isFocused ? accent.deep : C.ink3, fontWeight: isFocused ? '700' : '500' }]} numberOfLines={1}>
        {tr(label)}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 12, paddingBottom: 14, alignItems: 'center' },
  bar: { flexDirection: 'row', width: '100%', maxWidth: 520, paddingVertical: 6, paddingHorizontal: 6 },
  item: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: 2 },
  pill: { width: 52, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 11 },
});
