import { useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, SlideInDown, SlideOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/lib/auth';
import type { Role } from '@/lib/config';
import { t } from '@/lib/i18n';
import { askPermission, checkNotices, inviteShown, onNotificationTap, registerPush, setupNotifications, shouldInvite } from '@/lib/notify';
import { Icon } from '@/ui/Icon';
import { Button } from '@/ui/kit';
import { S, T } from '@/ui/theme';

const WHY: Record<Role, string> = {
  student: 'Uy ishi, natija va dars o‘zgarishlari kelganda telefoningiz ovoz bilan xabar beradi.',
  teacher: 'Dars, topshirilgan uy ishi va markaz xabarlari kelganda telefoningiz ovoz bilan xabar beradi.',
  parent: 'Farzandingizning davomati, baholari va to‘lovlari haqida telefoningiz ovoz bilan xabar beradi.',
};
const EVERY = 60_000;

/** Keeps notifications working while someone is signed in, and asks for the permission once, in our own words first. */
export function NotifyHost() {
  const { session, user, role, welcome } = useAuth();
  const [invite, setInvite] = useState(false);
  const id = user?.id;
  const open = !!session && !welcome;

  useEffect(() => {
    if (!open || !id || !role) return;
    let live = true;
    const look = () => {
      if (AppState.currentState === 'active') checkNotices(String(id), role).catch(() => {});
    };
    setupNotifications()
      .then(registerPush)
      .then(look)
      .catch(() => {});
    const poll = setInterval(look, EVERY);
    const state = AppState.addEventListener('change', look);
    const taps = onNotificationTap(role);
    // The app is read first; the question comes a moment later.
    const timer = setTimeout(async () => {
      if (live && (await shouldInvite().catch(() => false)) && live) {
        inviteShown();
        setInvite(true);
      }
    }, 1400);
    return () => {
      live = false;
      clearTimeout(timer);
      clearInterval(poll);
      state.remove();
      taps();
      setInvite(false);
    };
  }, [open, id, role]);

  return invite && role ? <Invite role={role} onClose={() => setInvite(false)} /> : null;
}

export function Invite({ role, onClose }: { role: Role; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const { accent } = useAuth();
  const [busy, setBusy] = useState(false);
  return (
    <View style={styles.root} accessibilityViewIsModal>
      <Animated.View entering={FadeIn.duration(200)} exiting={FadeOut.duration(160)} style={styles.dim}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel={t('Keyinroq')} />
      </Animated.View>
      <Animated.View
        entering={SlideInDown.duration(380).easing(Easing.bezier(0.23, 1, 0.32, 1))}
        exiting={SlideOutDown.duration(200)}
        style={[styles.card, { marginBottom: Math.max(insets.bottom, S.lg) }]}>
        <View style={[styles.bell, { backgroundColor: accent.soft }]}>
          <Icon name="bell" size={34} color={accent.tint} />
        </View>
        <Text style={[T.title, { textAlign: 'center' }]}>{t('Xabarlar ovoz bilan kelsinmi?')}</Text>
        <Text style={[T.sub, { textAlign: 'center' }]}>{t(WHY[role])}</Text>
        <View style={{ alignSelf: 'stretch', gap: S.xs, marginTop: S.sm }}>
          <Button
            label={t('Ruxsat berish')}
            icon="bell"
            loading={busy}
            onPress={async () => {
              setBusy(true);
              await askPermission().catch(() => {});
              onClose();
            }}
          />
          <Button label={t('Keyinroq')} kind="quiet" onPress={onClose} />
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end' },
  dim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(10,16,44,0.42)' },
  card: {
    marginHorizontal: S.md,
    alignItems: 'center',
    gap: S.sm,
    padding: S.xl,
    paddingTop: S.xxl,
    borderRadius: 32,
    backgroundColor: '#fff',
    width: 'auto',
    maxWidth: 520,
    boxShadow: '0 24px 60px -20px rgba(8,14,44,0.5)',
  } as ViewStyle,
  bell: { width: 76, height: 76, borderRadius: 26, alignItems: 'center', justifyContent: 'center', marginBottom: S.sm },
});
