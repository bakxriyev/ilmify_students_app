import { useEffect, useRef } from 'react';
import type { EmbedProps } from './Embed';
import { igEmbed } from './shared';

export function Embed({ path, height, title, onHeight }: EmbedProps) {
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.origin !== 'https://www.instagram.com' || e.source !== frame.current?.contentWindow) return;
      try {
        const d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data;
        if (d.type === 'MEASURE' && d.details.height > 0) onHeight(Math.ceil(d.details.height));
      } catch {
        /* not a size */
      }
    };
    window.addEventListener('message', on);
    return () => window.removeEventListener('message', on);
  }, [onHeight]);
  return <iframe ref={frame} src={igEmbed(path)} title={title} allow="encrypted-media; fullscreen; picture-in-picture" allowFullScreen style={{ display: 'block', width: '100%', height, border: 0, background: '#fff' }} />;
}
