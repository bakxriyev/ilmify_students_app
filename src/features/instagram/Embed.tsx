import { Linking } from 'react-native';
import { WebView } from 'react-native-webview';
import { igEmbed } from './shared';

export interface EmbedProps { path: string; height: number; title: string; onHeight: (h: number) => void; onFail: () => void }

const HOME = 'https://ilmify-edu.uz';
// Instagram sizes its page for a frame, not for a window of its own, and tells the frame its height.
const page = (src: string) => `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1"><style>html,body{margin:0;height:100%;background:#fff}iframe{display:block;width:100%;height:100%;border:0}</style></head><body><iframe src="${src}" allow="encrypted-media; fullscreen; picture-in-picture" allowfullscreen></iframe><script>addEventListener('message',function(e){if(e.origin!=='https://www.instagram.com')return;try{var d=typeof e.data==='string'?JSON.parse(e.data):e.data;if(d.type==='MEASURE'&&d.details.height>0)ReactNativeWebView.postMessage(String(Math.ceil(d.details.height)))}catch(x){}})</script></body></html>`;

const outside = (url: string) => {
  if (/^https:\/\//.test(url)) Linking.openURL(url).catch(() => {});
};

/** Instagram's own frame. A tap that leads out of it opens Instagram itself. */
export function Embed({ path, height, onHeight, onFail }: EmbedProps) {
  return (
    <WebView
      source={{ html: page(igEmbed(path)), baseUrl: HOME }}
      style={{ height, backgroundColor: '#fff' }}
      originWhitelist={['*']}
      javaScriptEnabled
      domStorageEnabled
      allowsInlineMediaPlayback
      allowsFullscreenVideo
      setSupportMultipleWindows
      onOpenWindow={(e) => outside(e.nativeEvent.targetUrl)}
      onShouldStartLoadWithRequest={(r) => {
        if (r.isTopFrame === false || r.url.startsWith(HOME) || r.url.startsWith('about:') || r.url.startsWith('data:')) return true;
        // Android does not say which frame it is: the embed page itself may load.
        if (/^https:\/\/www\.instagram\.com\/[^?#]*\/embed\//.test(r.url)) return true;
        outside(r.url);
        return false;
      }}
      onMessage={(e) => {
        const h = Number(e.nativeEvent.data);
        if (h > 0 && h < 6000) onHeight(h);
      }}
      onError={onFail}
      onContentProcessDidTerminate={onFail}
      onRenderProcessGone={onFail}
      scrollEnabled={false}
      nestedScrollEnabled={false}
      textZoom={100}
    />
  );
}
