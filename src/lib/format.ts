import { isEn, t } from './i18n';

export const MONTHS = [
  'Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun',
  'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr',
];
const WEEKDAYS = ['Yakshanba', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba'];
const WEEKDAYS_SHORT = ['Ya', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh'];
const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const WEEKDAYS_SHORT_EN = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
/** Month names in the interface language (an English-language center's students see English). */
export const monthNames = () => (isEn() ? MONTHS_EN : MONTHS);
/** Inside a sentence: Uzbek months are lower case, English ones keep the capital. */
export const monthInText = (name: string) => (isEn() ? name : name.toLowerCase());

/** Server dates arrive as "2026-12-02T00:00:00.000Z" or "2026-12-02"; the day is the first 10 chars. */
export function dayKey(v: string | Date | null | undefined): string {
  if (!v) return '';
  if (v instanceof Date) {
    const y = v.getFullYear();
    const m = String(v.getMonth() + 1).padStart(2, '0');
    const d = String(v.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return String(v).slice(0, 10);
}

export const todayKey = () => dayKey(new Date());

/** "2026-12-02" → local Date at midnight (no timezone drift). */
export function fromKey(k: string): Date {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function dayLabel(k: string): string {
  const d = fromKey(k);
  return isEn() ? `${MONTHS_EN[d.getMonth()]} ${d.getDate()}` : `${d.getDate()} ${MONTHS[d.getMonth()].toLowerCase()}`;
}

export function weekday(k: string, short = false): string {
  const i = fromKey(k).getDay();
  return short ? (isEn() ? WEEKDAYS_SHORT_EN : WEEKDAYS_SHORT)[i] : (isEn() ? WEEKDAYS_EN : WEEKDAYS)[i];
}

/** "Bugun", "Ertaga", "Kecha" or "Dushanba, 2 dekabr" — in the interface language. */
export function relativeDay(k: string): string {
  if (k === todayKey()) return t('Bugun');
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  if (k === dayKey(tomorrow)) return t('Ertaga');
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  if (k === dayKey(yesterday)) return t('Kecha');
  return `${weekday(k)}, ${dayLabel(k)}`;
}

export const monthTitle = (d: Date) => `${monthNames()[d.getMonth()]} ${d.getFullYear()}`;

/** "09:00:00" → "09:00" */
export const hm = (s: string | null | undefined) => (s ? s.slice(0, 5) : '');

export function timeRange(start?: string | null, end?: string | null): string {
  const s = hm(start);
  const e = hm(end);
  return s && e ? `${s} – ${e}` : s || e || '';
}

/** 1800000 → "1 800 000" (thin, non-breaking group separators). */
export function money(n: number | string | null | undefined): string {
  const v = Math.round(Number(n) || 0);
  return v.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

export function clock(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function ago(iso: string): string {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return t('hozirgina');
  if (diff < 3600) return t('{n} daqiqa oldin', { n: Math.floor(diff / 60) });
  if (diff < 86400) return t('{n} soat oldin', { n: Math.floor(diff / 3600) });
  if (diff < 86400 * 7) return t('{n} kun oldin', { n: Math.floor(diff / 86400) });
  return dayLabel(dayKey(iso));
}

export const fullName = (p?: { first_name?: string; last_name?: string } | null) =>
  p ? `${p.first_name ?? ''} ${p.last_name ?? ''}`.trim() : '';

export const initials = (p?: { first_name?: string; last_name?: string } | null) =>
  `${p?.first_name?.[0] ?? ''}${p?.last_name?.[0] ?? ''}`.toUpperCase() || '?';

/** "+998901234567" → "+998 90 123 45 67" */
export function prettyPhone(p?: string | null): string {
  if (!p) return '';
  const d = p.replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('998')) {
    return `+998 ${d.slice(3, 5)} ${d.slice(5, 8)} ${d.slice(8, 10)} ${d.slice(10, 12)}`;
  }
  return p;
}

export function parityLabel(p?: string | null): string {
  if (p === 'odd') return 'Du · Chor · Ju';
  if (p === 'even') return 'Se · Pay · Sha';
  if (p === 'daily' || p === 'every') return 'Har kuni';
  return '';
}

export function greeting(): string {
  const h = new Date().getHours();
  if (h < 5) return t('Xayrli tun');
  if (h < 12) return t('Xayrli tong');
  if (h < 18) return t('Xayrli kun');
  return t('Xayrli kech');
}

/** "12" → "12-xona"; a room with a name of its own ("IELTS zali") stays as it is. */
export const roomLabel = (name: string) => (/^\d+[A-Za-z]?$/.test(name.trim()) ? t('{r}-xona', { r: name.trim() }) : name.trim());
