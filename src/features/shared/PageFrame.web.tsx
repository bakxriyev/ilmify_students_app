import { useEffect, useImperativeHandle, useRef } from 'react';
import type { FrameProps } from './PageFrame';

/** A shared page in the app's web preview. */
export function PageFrame({ url, channel, title, calls, ref, onMessage }: FrameProps) {
  const frame = useRef<HTMLIFrameElement>(null);
  const origin = new URL(url).origin;
  useImperativeHandle(ref, () => ({ post: (msg) => frame.current?.contentWindow?.postMessage({ [channel]: msg }, origin) }));
  useEffect(() => {
    const listen = (e: MessageEvent) => {
      if (e.origin === origin && e.source === frame.current?.contentWindow && e.data?.[channel]) onMessage(e.data[channel]);
    };
    window.addEventListener('message', listen);
    return () => window.removeEventListener('message', listen);
  }, [origin, channel, onMessage]);
  return <iframe ref={frame} src={url} title={title} allow={calls ? 'microphone; camera; autoplay' : undefined} style={{ flex: 1, width: '100%', height: '100%', border: 0 }} />;
}
