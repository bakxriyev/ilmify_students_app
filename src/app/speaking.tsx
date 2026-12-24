import { router } from 'expo-router';
import { useKeepAwake } from 'expo-keep-awake';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Linking, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PageFrame, type FrameHandle } from '@/features/shared/PageFrame';
import { ApiError, request } from '@/lib/api';
import { API_URL } from '@/lib/config';
import { getLang, t } from '@/lib/i18n';
import { Icon } from '@/ui/Icon';
import { Button, haptic } from '@/ui/kit';
import { C, S, T } from '@/ui/theme';

const PAGE = `${API_URL}/speaking/view/`;
const ALLOWED = ['GET /speaking/me', 'PUT /speaking/me', 'POST /speaking/ticket'];
const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

/**
 * Speaking rooms: random partners of the same center. The page with the rooms is shared with the
 * student site (served by the API); this screen signs its requests and lets it use the microphone.
 */
export default function Speaking() {
  useKeepAwake();
  const { top, bottom } = useSafeAreaInsets();
  const frame = useRef<FrameHandle>(null);
  const [state, setState] = useState<'wait' | 'ready' | 'failed'>('wait');
  const [attempt, setAttempt] = useState(0);
  const [dark, setDark] = useState(true);

  useEffect(() => {
    if (state !== 'wait') return;
    const late = setTimeout(() => {
      setDark(false);
      setState('failed');
    }, 25_000);
    return () => clearTimeout(late);
  }, [state, attempt]);

  // Android's back button: the page decides, so a talk is not dropped by accident.
  useEffect(() => {
    if (state !== 'ready') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      frame.current?.post({ t: 'back' });
      return true;
    });
    return () => sub.remove();
  }, [state]);

  const onMessage = useCallback(
    async (m: any) => {
      const post = (msg: object) => frame.current?.post(msg);
      if (m.t === 'ready') {
        setState('ready');
        post({ t: 'init', platform: 'app', lang: getLang(), top, bottom });
      } else if (m.t === 'call') {
        if (!ALLOWED.includes(`${m.method} ${m.path}`)) return post({ t: 'res', id: m.id, ok: false, status: 403 });
        try {
          post({ t: 'res', id: m.id, ok: true, data: await request(m.path, { method: m.method, body: m.body }) });
        } catch (e) {
          post({ t: 'res', id: m.id, ok: false, status: e instanceof ApiError ? e.status : 0 });
        }
      } else if (m.t === 'back') leave();
      else if (m.t === 'screen') setDark(m.dark === true);
      else if (m.t === 'settings') Linking.openSettings().catch(() => {});
      else if (m.t === 'haptic') (m.k === 'success' ? haptic.success : haptic.tap)();
    },
    [top, bottom],
  );

  return (
    <View style={[styles.root, dark && styles.night]}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      {state === 'failed' ? (
        <View style={styles.middle} accessibilityRole="alert">
          <Icon name="offline" size={36} color={C.ink3} />
          <Text style={[T.title, styles.center]}>{t('Speaking ochilmadi')}</Text>
          <Text style={[T.sub, styles.center]}>{t('Internetni tekshirib, qayta urinib ko‘ring.')}</Text>
          <View style={styles.buttons}>
            <Button
              label={t('Qayta urinish')}
              icon="refresh"
              onPress={() => {
                setAttempt((n) => n + 1);
                setDark(true);
                setState('wait');
              }}
            />
            <Button label={t('Orqaga')} kind="quiet" onPress={leave} />
          </View>
        </View>
      ) : (
        <>
          <PageFrame
            key={attempt}
            ref={frame}
            url={PAGE}
            channel="ilmifySpeaking"
            title="Speaking"
            calls
            onMessage={onMessage}
            onFail={() => {
              setDark(false);
              setState('failed');
            }}
          />
          {state === 'wait' ? (
            <View style={[StyleSheet.absoluteFill, styles.middle]} pointerEvents="none">
              <ActivityIndicator size="large" color="#FFFFFF" />
            </View>
          ) : null}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#EEF2FB' },
  night: { backgroundColor: '#2447DC' },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: S.sm, padding: S.xxl },
  center: { textAlign: 'center' },
  buttons: { alignSelf: 'stretch', maxWidth: 360, gap: S.xs, marginTop: S.md },
});
