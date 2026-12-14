import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { useState } from 'react';
import { Linking, Platform, StyleSheet, Text, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { api, type CheckRecord } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { clock, dayLabel, relativeDay, todayKey } from '@/lib/format';
import { useLoad } from '@/lib/use-load';
import { Glass } from '@/ui/Glass';
import { Icon } from '@/ui/Icon';
import { Button, Empty, ErrorBox, haptic, IconTile, Loading, Pill, Row, Screen, Section } from '@/ui/kit';
import { C, S, T } from '@/ui/theme';
import { t } from '@/lib/i18n';

function meters(aLat: number, aLon: number, bLat: number, bLon: number) {
  const R = 6371000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(bLat - aLat);
  const dLon = rad(bLon - aLon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

async function locate(): Promise<{ latitude: number; longitude: number }> {
  const perm = await Location.requestForegroundPermissionsAsync();
  if (!perm.granted) {
    throw new Error(
      perm.canAskAgain
        ? 'Joylashuvga ruxsat bermadingiz. Kelganingizni tasdiqlash uchun ruxsat kerak.'
        : 'Joylashuv ruxsati o‘chirilgan. Sozlamalardan Ilmify uchun joylashuvni yoqing.',
    );
  }
  const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
  return { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
}

export default function CheckIn() {
  const { accent } = useMe();
  const q = useLoad(async () => {
    const [center, records] = await Promise.all([api.centerLocation().catch(() => null), api.myRecords(10)]);
    return { center, records };
  }, []);
  const [busy, setBusy] = useState<'in' | 'out' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [settings, setSettings] = useState(false);
  const [distance, setDistance] = useState<number | null>(null);

  const today = q.data?.records.find((r) => r.date?.slice(0, 10) === todayKey()) ?? null;
  const center = q.data?.center;

  const fail = (e: any) => {
    haptic.warn();
    const msg = e?.message ?? 'Xatolik yuz berdi';
    setError(msg);
    setSettings(/Sozlamalardan/.test(msg));
  };

  const checkIn = async (withSelfie: boolean) => {
    setBusy('in');
    setError(null);
    try {
      const pos = await locate();
      if (center) setDistance(meters(pos.latitude, pos.longitude, Number(center.latitude), Number(center.longitude)));
      const form = new FormData();
      form.append('latitude', String(pos.latitude));
      form.append('longitude', String(pos.longitude));
      if (withSelfie) {
        const cam = await ImagePicker.requestCameraPermissionsAsync();
        if (!cam.granted) throw new Error('Selfi uchun kameraga ruxsat kerak. Selfisiz ham belgilashingiz mumkin.');
        const shot = await ImagePicker.launchCameraAsync({
          cameraType: ImagePicker.CameraType.front,
          quality: 0.6,
          allowsEditing: false,
        });
        if (shot.canceled) {
          setBusy(null);
          return;
        }
        const a = shot.assets[0];
        form.append('selfie', { uri: a.uri, name: 'selfie.jpg', type: a.mimeType ?? 'image/jpeg' } as unknown as Blob);
      }
      await api.checkIn(form);
      haptic.success();
      q.refresh();
    } catch (e) {
      fail(e);
    } finally {
      setBusy(null);
    }
  };

  const checkOut = async () => {
    setBusy('out');
    setError(null);
    try {
      const pos = await locate();
      await api.checkOut(pos.latitude, pos.longitude);
      haptic.success();
      q.refresh();
    } catch (e) {
      fail(e);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen back title={t('Kelib-ketish')} refreshing={q.refreshing} onRefresh={q.refresh}>
      {q.loading ? (
        <Loading />
      ) : q.error && !q.data ? (
        <ErrorBox message={q.error} onRetry={q.reload} />
      ) : q.data ? (
        <>
          <Glass strong style={styles.main}>
            <Animated.View key={today?.status ?? 'none'} entering={ZoomIn.springify().damping(16)}>
              <View style={[styles.ring, { backgroundColor: today ? (today.check_out ? C.noneSoft : C.presentSoft) : accent.soft }]}>
                <Icon name={today ? (today.check_out ? 'checkAll' : 'arrived') : 'pin'} size={38} color={today ? (today.check_out ? C.ink2 : C.present) : accent.tint} />
              </View>
            </Animated.View>
            <Text style={[T.title, { textAlign: 'center' }]}>
              {!today ? 'Bugun hali belgilanmagan' : today.check_out ? 'Bugungi ish yakunlandi' : 'Siz markazdasiz'}
            </Text>
            <Text style={[T.sub, { textAlign: 'center' }]}>
              {!today
                ? center
                  ? `Markazdan ${center.radius} m radius ichida bo‘lsangiz belgilanadi.`
                  : 'Markaz manzili hali sozlanmagan. Administratorga ayting.'
                : today.check_out
                  ? `Keldingiz ${clock(today.check_in)}, ketdingiz ${clock(today.check_out)}.`
                  : `Kelgan vaqtingiz ${clock(today.check_in)}. Ketayotganda “Ketdim” ni bosing.`}
            </Text>
            {distance !== null ? <Pill tone={center && distance <= center.radius ? 'present' : 'warn'} icon="pin" label={`Markazgacha ${Math.round(distance)} m`} /> : null}

            {error ? (
              <View style={styles.error} accessibilityLiveRegion="polite">
                <Icon name="error" size={16} color={C.absent} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}
            {settings ? <Button label="Sozlamalarni ochish" kind="glass" onPress={() => Linking.openSettings()} /> : null}

            {!today && center ? (
              <View style={{ alignSelf: 'stretch', gap: S.sm }}>
                {Platform.OS !== 'web' ? (
                  <Button label={t('Keldim · selfi bilan')} icon="camera" onPress={() => checkIn(true)} loading={busy === 'in'} disabled={!!busy} />
                ) : null}
                <Button
                  label={Platform.OS === 'web' ? 'Keldim' : 'Selfisiz belgilash'}
                  kind={Platform.OS === 'web' ? 'primary' : 'glass'}
                  icon="arrived"
                  onPress={() => checkIn(false)}
                  loading={Platform.OS === 'web' && busy === 'in'}
                  disabled={!!busy}
                />
              </View>
            ) : null}
            {today && !today.check_out ? (
              <Button label={t('Ketdim')} icon="logout" onPress={checkOut} loading={busy === 'out'} disabled={!!busy} style={{ alignSelf: 'stretch' }} />
            ) : null}
          </Glass>

          {center ? (
            <Glass style={styles.center}>
              <IconTile icon="school" color={accent.deep} bg={accent.soft} />
              <View style={{ flex: 1 }}>
                <Text style={T.head} numberOfLines={1}>{center.name}</Text>
                {center.address ? <Text style={T.small} numberOfLines={2}>{center.address}</Text> : null}
              </View>
            </Glass>
          ) : null}

          <Section title={t('Oxirgi kunlar')}>
            {q.data.records.length ? (
              <Glass style={{ paddingHorizontal: S.lg }}>
                {q.data.records.map((r: CheckRecord, i) => (
                  <Row
                    key={r.id}
                    last={i === q.data!.records.length - 1}
                    title={relativeDay(r.date.slice(0, 10)) === t('Bugun') ? t('Bugun') : dayLabel(r.date.slice(0, 10))}
                    subtitle={`Keldi ${clock(r.check_in)} · Ketdi ${clock(r.check_out)}${r.distance ? ` · ${Math.round(Number(r.distance))} m` : ''}`}
                    right={
                      r.check_out ? (
                        <Pill tone="none" label={t('Tugagan')} />
                      ) : r.date.slice(0, 10) === todayKey() ? (
                        <Pill tone="present" label={t('Markazda')} />
                      ) : (
                        <Pill tone="warn" label={t('Ketish yo‘q')} />
                      )
                    }
                  />
                ))}
              </Glass>
            ) : (
              <Empty icon="calendar" title={t('Hali yozuv yo‘q')} />
            )}
          </Section>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  main: { padding: S.xl, alignItems: 'center', gap: S.md },
  ring: { width: 92, height: 92, borderRadius: 46, alignItems: 'center', justifyContent: 'center' },
  error: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: S.sm, backgroundColor: C.absentSoft, padding: S.md, borderRadius: 12 },
  errorText: { color: C.absent, fontSize: 14, fontWeight: '600', flex: 1 },
  center: { flexDirection: 'row', alignItems: 'center', gap: S.md, padding: S.lg },
});
