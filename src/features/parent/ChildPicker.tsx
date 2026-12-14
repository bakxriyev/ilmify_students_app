import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { fileUrl } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { Glass } from '@/ui/Glass';
import { Avatar, haptic, Tap } from '@/ui/kit';
import { C, R, S } from '@/ui/theme';
import { useChild } from './child-context';

/** Shown only when a parent has more than one child; the choice carries across tabs. */
export function ChildPicker() {
  const { kids, child, select } = useChild();
  const { accent } = useAuth();
  if (kids.length < 2) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -S.lg }} contentContainerStyle={{ paddingHorizontal: S.lg, gap: S.sm }} accessibilityRole="tablist">
      {kids.map((k) => {
        const on = String(k.id) === String(child?.id);
        return (
          <Tap
            key={k.id}
            onPress={() => {
              if (!on) haptic.tap();
              select(String(k.id));
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}>
            {on ? (
              <View style={[styles.chip, { backgroundColor: accent.tint }]}>
                <Avatar uri={fileUrl(k.photo, 'students')} person={k} size={30} ring />
                <Text style={[styles.name, { color: '#fff' }]}>{k.first_name}</Text>
              </View>
            ) : (
              <Glass radius={R.pill} strong style={styles.chip}>
                <Avatar uri={fileUrl(k.photo, 'students')} person={k} size={30} />
                <Text style={[styles.name, { color: C.ink2 }]}>{k.first_name}</Text>
              </Glass>
            )}
          </Tap>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', gap: S.sm, height: 44, paddingLeft: 7, paddingRight: S.lg, borderRadius: R.pill },
  name: { fontSize: 15, fontWeight: '700' },
});
