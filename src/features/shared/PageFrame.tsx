import { useImperativeHandle, useRef, type Ref } from 'react';
import { Linking, StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';

export interface FrameHandle { post: (msg: object) => void }

export interface FrameProps {
  url: string;
  /** The page's own name for its messages. */
  channel: 'ilmifyMap' | 'ilmifySpeaking';
  title: string;
  /** The page talks: it may ask for the microphone and camera and play sound by itself. */
  calls?: boolean;
  ref: Ref<FrameHandle>;
  onMessage: (m: any) => void;
  onFail: () => void;
}

/** A page shared with the student site (live map, speaking rooms) inside the app. */
export function PageFrame({ url, channel, calls, ref, onMessage, onFail }: FrameProps) {
  const web = useRef<WebView<object>>(null);
  useImperativeHandle(ref, () => ({
    // Line separators are valid JSON but end a line of script on older engines.
    post: (msg) => web.current?.injectJavaScript(`window.__${channel}&&window.__${channel}(${JSON.stringify(msg).replace(/\u2028|\u2029/g, ' ')});true;`),
  }));
  return (
    <WebView<object>
      ref={web}
      source={{ uri: url }}
      style={styles.web}
      onMessage={(e) => {
        // Only this page may speak to the app.
        if (!e.nativeEvent.url.startsWith(url)) return;
        try {
          onMessage(JSON.parse(e.nativeEvent.data));
        } catch {
          /* not ours */
        }
      }}
      onShouldStartLoadWithRequest={(r) => {
        if (r.url.startsWith(url) || r.url === 'about:blank') return true;
        if (/^https:/.test(r.url)) Linking.openURL(r.url).catch(() => {});
        return false;
      }}
      onError={onFail}
      onHttpError={onFail}
      onContentProcessDidTerminate={onFail}
      onRenderProcessGone={onFail}
      setSupportMultipleWindows={false}
      javaScriptEnabled
      mediaPlaybackRequiresUserAction={!calls}
      allowsInlineMediaPlayback
      mediaCapturePermissionGrantType={calls ? 'grant' : 'deny'}
      domStorageEnabled
      bounces={false}
      overScrollMode="never"
      scrollEnabled={false}
      contentInsetAdjustmentBehavior="never"
      automaticallyAdjustContentInsets={false}
      allowsLinkPreview={false}
      textZoom={100}
    />
  );
}

const styles = StyleSheet.create({ web: { flex: 1, backgroundColor: 'transparent' } });
