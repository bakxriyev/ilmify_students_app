import { fileUrl } from '@/lib/api';
import { sameUser, type ChatMessage, type Quote } from '@/lib/chat';
import { dayKey, dayLabel, relativeDay, todayKey } from '@/lib/format';
import { t } from '@/lib/i18n';

export type Accent = { tint: string; deep: string; soft: string };
export type Me = { id: string; type: string; name: string };

export const hm = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

export const ROLE_LABEL: Record<string, string> = {
  main_teacher: 'Asosiy ustoz',
  support_teacher: 'Yordamchi ustoz',
  student: 'O‘quvchi',
};

export const quoteText = (q: Pick<Quote, 'message_type' | 'text' | 'file_name'> & { deleted?: boolean }) =>
  q.deleted
    ? t('O‘chirilgan xabar')
    : q.message_type === 'image'
      ? q.text
        ? t('Rasm · {n}', { n: q.text })
        : t('Rasm')
      : q.message_type === 'file'
        ? t('Fayl · {n}', { n: q.file_name ?? '' })
        : q.text ?? '';

export function photoOf(type: string, photo?: string | null) {
  return photo ? fileUrl(photo, type === 'teacher' ? 'teachers' : 'students') : undefined;
}

/** "bugun 17:05", "kecha 09:12", "3 dekabr 18:40". */
export function when(iso: string) {
  const k = dayKey(iso);
  const rel = k === todayKey() ? t('Bugun') : relativeDay(k);
  const day = rel === t('Bugun') || rel === t('Kecha') ? rel.toLowerCase() : dayLabel(k);
  return `${day} ${hm(iso)}`;
}

/** One chip per emoji, yours marked. */
export function groupReactions(m: ChatMessage, me: { id: string; type: string }) {
  const by = new Map<string, { emoji: string; count: number; mine: boolean }>();
  for (const r of m.reactions ?? []) {
    const cur = by.get(r.emoji) ?? { emoji: r.emoji, count: 0, mine: false };
    cur.count++;
    if (sameUser(r.user_id, r.user_type, me.id, me.type)) cur.mine = true;
    by.set(r.emoji, cur);
  }
  return [...by.values()];
}

export const isMine = (m: ChatMessage, me: { id: string; type: string }) => sameUser(m.sender_id, m.sender_type, me.id, me.type);
