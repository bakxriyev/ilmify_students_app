import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { fileUrl, request } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { ROLE_LABEL, VARIANT } from '@/lib/config';
import { fullName, prettyPhone } from '@/lib/format';
import { Glass } from '@/ui/Glass';
import { Icon, type IconName } from '@/ui/Icon';
import { Avatar, haptic, IconTile, Row, Screen, Section } from '@/ui/kit';
import { C, S, T } from '@/ui/theme';
import { t } from '@/lib/i18n';

export function confirm(title: string, message: string, ok: string, onOk: () => void) {
  if (Platform.OS === 'web') {
    if (globalThis.confirm?.(`${t(title)}\n\n${t(message)}`)) onOk();
    return;
  }
  Alert.alert(t(title), t(message), [
    { text: t('Bekor qilish'), style: 'cancel' },
    { text: t(ok), style: 'destructive', onPress: onOk },
  ]);
}

export function MenuRow({ icon, title, subtitle, onPress, last, danger }: { icon: IconName; title: string; subtitle?: string; onPress: () => void; last?: boolean; danger?: boolean }) {
  const { accent } = useAuth();
  return (
    <Row
      onPress={onPress}
      last={last}
      left={<IconTile icon={icon} color={danger ? C.absent : accent.deep} bg={danger ? C.absentSoft : accent.soft} size={36} />}
      title={t(title)}
      titleStyle={danger ? { color: C.absent } : undefined}
      subtitle={subtitle ? t(subtitle) : undefined}
      right={danger ? undefined : <Icon name="chevronRight" size={15} color={C.ink3} />}
    />
  );
}

export function ProfileScreen({ children, photoFolder, center }: { children?: ReactNode; photoFolder: string; center?: string | null }) {
  const { user, role, signOut, accent, setUser } = useAuth();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  if (!user || !role) return null;
  const canEdit = role === 'student';
  const photo = fileUrl(user.photo, photoFolder);

  const upload = async (asset: ImagePicker.ImagePickerAsset) => {
    if (asset.fileSize && asset.fileSize > 8 * 1024 * 1024) {
      setMsg(t('Rasm 8 MB dan katta bo‘lmasin'));
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const form = new FormData();
      const name = asset.fileName || `profil-${Date.now()}.jpg`;
      if (Platform.OS === 'web') {
        const blob = (asset as { file?: File }).file ?? (await (await fetch(asset.uri)).blob());
        form.append('photo', blob, name);
      } else {
        form.append('photo', { uri: asset.uri, name, type: asset.mimeType || 'image/jpeg' } as unknown as Blob);
      }
      const res = await request<{ photo: string }>('/api/student-auth/photo', { method: 'POST', form });
      setUser({ ...user, photo: res.photo });
      haptic.success();
      setMsg(t('Rasm yangilandi'));
    } catch (e: any) {
      haptic.warn();
      setMsg(e?.message || t('Rasmni saqlab bo‘lmadi'));
    } finally {
      setBusy(false);
    }
  };

  const pick = async (from: 'library' | 'camera') => {
    if (from === 'camera') {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        setMsg(t('Kameraga ruxsat berilmadi'));
        return;
      }
    }
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.85 };
    const res = from === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (!res.canceled && res.assets?.[0]) await upload(res.assets[0]);
  };

  const remove = async () => {
    setBusy(true);
    setMsg(null);
    try {
      await request('/api/student-auth/photo', { method: 'DELETE' });
      setUser({ ...user, photo: null } as any);
      setMsg(t('Rasm olib tashlandi'));
    } catch (e: any) {
      setMsg(e?.message || t('Rasmni saqlab bo‘lmadi'));
    } finally {
      setBusy(false);
    }
  };

  const change = () => {
    if (busy) return;
    if (Platform.OS === 'web') return void pick('library');
    Alert.alert(t('Profil rasmi'), undefined, [
      { text: t('Galereyadan tanlash'), onPress: () => pick('library') },
      { text: t('Suratga olish'), onPress: () => pick('camera') },
      ...(photo ? [{ text: t('Olib tashlash'), style: 'destructive' as const, onPress: remove }] : []),
      { text: t('Bekor qilish'), style: 'cancel' as const },
    ]);
  };

  return (
    <Screen title={t('Profil')}>
      <Glass style={styles.card}>
        {canEdit ? (
          <Pressable onPress={change} accessibilityRole="button" accessibilityLabel={t('Rasmni o‘zgartirish')} style={{ alignSelf: 'center' }}>
            <Avatar uri={photo} person={user} size={84} ring />
            <View style={[styles.cam, { backgroundColor: accent.tint }]}>
              {busy ? <ActivityIndicator size="small" color="#fff" /> : <Icon name="camera" size={15} color="#fff" />}
            </View>
          </Pressable>
        ) : (
          <Avatar uri={photo} person={user} size={84} ring />
        )}
        <Text style={[T.title, { textAlign: 'center' }]}>{fullName(user)}</Text>
        <Text style={[T.sub, { textAlign: 'center' }]}>
          {t(ROLE_LABEL[role])}
          {center ? ` · ${center}` : ''}
        </Text>
        <View style={styles.phone}>
          <Icon name="phone" size={14} color={C.ink3} />
          <Text style={[T.sub, { fontVariant: ['tabular-nums'] }]}>{prettyPhone(user.phone_number)}</Text>
        </View>
        {canEdit ? (
          <View style={styles.photoBtns}>
            <Pressable disabled={busy} onPress={change} style={[styles.photoBtn, { backgroundColor: accent.soft }]} accessibilityRole="button">
              <Text style={[styles.photoBtnText, { color: accent.deep }]}>{photo ? t('Rasmni almashtirish') : t('Rasm qo‘yish')}</Text>
            </Pressable>
            {photo && Platform.OS === 'web' ? (
              <Pressable disabled={busy} onPress={remove} style={[styles.photoBtn, { backgroundColor: C.absentSoft }]} accessibilityRole="button">
                <Text style={[styles.photoBtnText, { color: C.absent }]}>{t('Olib tashlash')}</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
        {msg ? <Text style={[T.small, { color: accent.deep, fontWeight: '700', textAlign: 'center' }]} accessibilityLiveRegion="polite">{msg}</Text> : null}
      </Glass>

      {children}

      <Section title={t('Sozlamalar')}>
        <Glass style={{ paddingHorizontal: S.lg }}>
          <MenuRow icon="bell" title={t('Bildirishnomalar')} onPress={() => router.push('/notifications')} />
          <MenuRow icon="lock" title={t('Parolni o‘zgartirish')} onPress={() => router.push('/password')} />
          <MenuRow
            icon="logout"
            title={t('Chiqish')}
            danger
            last
            onPress={() => confirm(t('Hisobdan chiqasizmi?'), t('Qayta kirish uchun telefon raqam va parol kerak bo‘ladi.'), t('Chiqish'), signOut)}
          />
        </Glass>
      </Section>

      <Text style={[T.tiny, { textAlign: 'center' }]}>
        Ilmify{VARIANT === 'all' ? '' : ` ${t(ROLE_LABEL[role])}`} · 1.0.0
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  cam: { position: 'absolute', right: -2, bottom: -2, width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#fff' },
  photoBtns: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 4 },
  photoBtn: { height: 36, paddingHorizontal: 16, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  photoBtnText: { fontSize: 14, fontWeight: '700' },
  card: { padding: S.xl, alignItems: 'center', gap: S.xs },
  phone: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
});
