import { createElement } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useVideoPlayer, VideoView } from 'expo-video';
import { WebView } from 'react-native-webview';
import { mediaUrl, youtubeId } from '@/lib/lms';
import { Icon } from '@/ui/Icon';
import { S } from '@/ui/theme';
import { t } from '@/lib/i18n';

const embed = (id: string) => `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0&modestbranding=1`;

// YouTube refuses embeds without a referrer, so the iframe is served from our own origin.
const page = (id: string) => `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1"><style>html,body{margin:0;height:100%;background:#000}iframe{position:absolute;inset:0;width:100%;height:100%;border:0}</style></head><body><iframe src="${embed(id)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></body></html>`;

/** Plays a lesson video or film inside the app: YouTube in an embedded player, files in the native one. */
export function VideoModal({ url, title, onClose }: { url: string | null; title: string; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={!!url} animationType="fade" supportedOrientations={['portrait', 'landscape']} onRequestClose={onClose} statusBarTranslucent>
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <View style={styles.head}>
          <Text style={styles.title} numberOfLines={1}>{title}</Text>
          <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('Yopish')} style={({ pressed }) => [styles.close, pressed && { opacity: 0.7 }]}>
            <Icon name="close" size={18} color="#fff" />
          </Pressable>
        </View>
        <View style={styles.stage}>{url ? <Player url={url} /> : null}</View>
        <View style={{ height: insets.bottom + S.lg }} />
      </View>
    </Modal>
  );
}

function Player({ url }: { url: string }) {
  const yt = youtubeId(url);
  if (yt) {
    if (Platform.OS === 'web')
      return createElement('iframe', { src: embed(yt), allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen', allowFullScreen: true, style: { width: '100%', height: '100%', border: 0 } });
    return (
      <WebView
        source={{ html: page(yt), baseUrl: 'https://ilmify-edu.uz' }}
        style={styles.web}
        allowsInlineMediaPlayback
        allowsFullscreenVideo
        mediaPlaybackRequiresUserAction={false}
        javaScriptEnabled
        originWhitelist={['*']}
      />
    );
  }
  return <FilePlayer uri={mediaUrl(url)!} />;
}

function FilePlayer({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = false;
    p.play();
  });
  return <VideoView player={player} style={styles.web} contentFit="contain" nativeControls fullscreenOptions={{ enable: true }} allowsPictureInPicture />;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  head: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingHorizontal: S.lg, paddingVertical: S.md },
  title: { flex: 1, color: '#fff', fontSize: 16, fontWeight: '700' },
  close: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  stage: { flex: 1, justifyContent: 'center' },
  web: { width: '100%', aspectRatio: 16 / 9, backgroundColor: '#000' },
});
