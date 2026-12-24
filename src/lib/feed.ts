import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { fileUrl, request } from './api';
import { API_URL } from './config';

/** A center's news post. Only the reader's own center's posts ever arrive. */
export interface News {
  id: number;
  title: string;
  description?: string | null;
  media_url?: string | null;
  media_type?: 'image' | 'video' | null;
  news_date?: string | null;
  created_at?: string;
  createdAt?: string;
}

/** A story: one photo or video with a caption, posted by the center's admin. */
export interface Story {
  id: number;
  title: string;
  description?: string | null;
  media_url: string;
  media_type: 'image' | 'video';
  /** `p/CODE` or `reel/CODE`: an Instagram post, shown in Instagram's own frame. */
  instagram?: string | null;
  likes: number;
  views: number;
  created_at: string;
  seen?: boolean;
  liked?: boolean;
  center_name?: string | null;
  center_logo?: string | null;
}

export const newsMedia = (n: Pick<News, 'media_url'>) => fileUrl(n.media_url, 'news');
export const storyMedia = (s: Pick<Story, 'media_url'>) => fileUrl(s.media_url, 'stories');
/** `uploads/centers/…` as the API returns it. */
export const centerLogo = (p?: string | null) => (p ? (/^https?:\/\//.test(p) ? p : `${API_URL}/${p.replace(/^\//, '')}`) : undefined);
export const newsDate = (n: News) => n.news_date || n.created_at || n.createdAt || '';

export const feedApi = {
  news: () => request<News[]>('/news'),
  newsOne: (id: number | string) => request<News>(`/news/${id}`),
  stories: () => request<Story[]>('/stories?ig=1'),
  view: (id: number) => request<{ views: number }>(`/stories/${id}/view`, { method: 'POST' }),
  like: (id: number, on: boolean) => request<{ likes: number; liked: boolean }>(`/stories/${id}/${on ? 'like' : 'unlike'}`, { method: 'POST' }),
};

/* ------------------------------------------------------------ story store */
/*
 * One list shared by the home row and the full-screen viewer, so a story watched in
 * the viewer loses its ring on the home screen at once, without a refetch.
 */

let stories: Story[] | null = null;
let failed = false;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const subscribe = (f: () => void) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};

/** Unseen stories first (oldest first, so they play in order), then the ones already watched. */
function order(list: Story[]) {
  const t = (s: Story) => new Date(s.created_at).getTime();
  return [...list.filter((s) => !s.seen).sort((a, b) => t(a) - t(b)), ...list.filter((s) => s.seen).sort((a, b) => t(b) - t(a))];
}

export async function loadStories() {
  try {
    const list = await feedApi.stories();
    // A story already watched on this device stays watched even if the server answer was older.
    const seen = new Set((stories ?? []).filter((s) => s.seen).map((s) => s.id));
    stories = order(list.map((s) => (seen.has(s.id) ? { ...s, seen: true } : s)));
    failed = false;
  } catch {
    failed = true;
  }
  emit();
}

export function patchStory(id: number, patch: Partial<Story>) {
  if (!stories) return;
  stories = stories.map((s) => (s.id === id ? { ...s, ...patch } : s));
  emit();
}

/** Marks a story watched, here and on the server (once). */
export function markSeen(id: number) {
  const s = stories?.find((x) => x.id === id);
  if (!s || s.seen) return;
  patchStory(id, { seen: true, views: s.views + 1 });
  feedApi.view(id).catch(() => {});
}

export async function toggleLike(id: number) {
  const s = stories?.find((x) => x.id === id);
  if (!s) return;
  const on = !s.liked;
  patchStory(id, { liked: on, likes: Math.max(0, s.likes + (on ? 1 : -1)) });
  try {
    const r = await feedApi.like(id, on);
    patchStory(id, { likes: r.likes });
  } catch {
    patchStory(id, { liked: !on, likes: s.likes });
  }
}

/** Clears what one account loaded before another signs in. */
export function resetStories() {
  stories = null;
  emit();
}

export function useStories() {
  const list = useSyncExternalStore(subscribe, () => stories, () => stories);
  const error = useSyncExternalStore(subscribe, () => failed, () => failed);
  useEffect(() => {
    if (!stories) loadStories();
  }, []);
  const reload = useCallback(() => loadStories(), []);
  return { stories: list, error, reload };
}
