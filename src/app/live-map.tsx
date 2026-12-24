import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PageFrame, type FrameHandle } from '@/features/shared/PageFrame';
import { ApiError, request } from '@/lib/api';
import { API_URL } from '@/lib/config';
import { getLang, t } from '@/lib/i18n';
import { liveShare } from '@/lib/live-share';
import { getPref, isWinter } from '@/lib/prefs';
import { play, warmSounds } from '@/lib/sound';
import { Icon } from '@/ui/Icon';
import { Button, haptic } from '@/ui/kit';
import { C, S, T } from '@/ui/theme';

const PAGE = `${API_URL}/live-map/view/`;
const ALLOWED = /^\/live-map(\/me|\/group\/\d+)?$/;
const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

/**
 * The group's live map. The map itself is one page shared with the student site (served by the
 * API); this screen signs its requests and gives it the student's place.
 */
export default function LiveMap() {
  const insets = useSafeAreaInsets();
  const frame = useRef<FrameHandle>(null);
  const [state, setState] = useState<'wait' | 'ready' | 'failed'>('wait');
  const [attempt, setAttempt] = useState(0);
  const { top, bottom } = insets;

  useEffect(() => {
    warmSounds('complete');
    const off = liveShare.on((e) => frame.current?.post(e));
    return () => {
      off();
      liveShare.closeMap();
    };
  }, []);

  useEffect(() => {
    if (state !== 'wait') return;
    const late = setTimeout(() => setState('failed'), 25_000);
    return () => clearTimeout(late);
  }, [state, attempt]);

  const onMessage = useCallback(
    async (m: any) => {
      const post = (msg: object) => frame.current?.post(msg);
      if (m.t === 'ready') {
        setState('ready');
        const now = liveShare.now();
        post({ t: 'init', platform: 'app', lang: getLang(), snow: getPref('snow') && isWinter(), base: API_URL, geo: now.geo, top, bottom });
        if (now.here) post({ t: 'here', ...now.here });
        liveShare.openMap();
      } else if (m.t === 'call') {
        if (!ALLOWED.test(m.path) || !['GET', 'PUT'].includes(m.method)) return post({ t: 'res', id: m.id, ok: false, status: 403 });
        try {
          post({ t: 'res', id: m.id, ok: true, data: await request(m.path, { method: m.method, body: m.body }) });
        } catch (e) {
          post({ t: 'res', id: m.id, ok: false, status: e instanceof ApiError ? e.status : 0 });
        }
      } else if (m.t === 'share') liveShare.set(m.on === true);
      else if (m.t === 'back') leave();
      else if (m.t === 'settings') Linking.openSettings().catch(() => {});
      else if (m.t === 'sound') play('complete');
      else if (m.t === 'haptic') (m.k === 'success' ? haptic.success : haptic.tap)();
    },
    [top, bottom],
  );

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      {state === 'failed' ? (
        <View style={styles.middle} accessibilityRole="alert">
          <Icon name="offline" size={36} color={C.ink3} />
          <Text style={[T.title, styles.center]}>{t('Xarita ochilmadi')}</Text>
          <Text style={[T.sub, styles.center]}>{t('Internetni tekshirib, qayta urinib ko‘ring.')}</Text>
          <View style={styles.buttons}>
            <Button
              label={t('Qayta urinish')}
              icon="refresh"
              onPress={() => {
                setAttempt((n) => n + 1);
                setState('wait');
              }}
            />
            <Button label={t('Orqaga')} kind="quiet" onPress={leave} />
          </View>
        </View>
      ) : (
        <>
          <PageFrame key={attempt} ref={frame} url={PAGE} channel="ilmifyMap" title={t('Jonli xarita')} onMessage={onMessage} onFail={() => setState('failed')} />
          {state === 'wait' ? (
            <View style={[StyleSheet.absoluteFill, styles.middle]} pointerEvents="none">
              <ActivityIndicator size="large" color="#2F5BFF" />
            </View>
          ) : null}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#DFE8F5' },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: S.sm, padding: S.xxl },
  center: { textAlign: 'center' },
  buttons: { alignSelf: 'stretch', maxWidth: 360, gap: S.xs, marginTop: S.md },
});
