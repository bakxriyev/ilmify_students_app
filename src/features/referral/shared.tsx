import { request } from '@/lib/api';
import type { Tone } from '@/ui/kit';

/*
 * "Bring a friend" (backend: /referrals): the student's own link, what it earns, and every friend who
 * came by it. A friend who did not start stays on the list, without the reason.
 */
export type Stage = 'new' | 'contacted' | 'trial' | 'studying' | 'left' | 'declined';
export type RewardType = 'discount' | 'coins' | 'gift';
export interface MyReferral {
  enabled: boolean;
  reward: { type: RewardType; percent: number; months: number; coins: number; gift: string | null; note: string | null; max_percent: number };
  code: string;
  link: string | null;
  items: {
    id: number; name: string; stage: Stage; group: string | null; created_at: string; stage_at: string;
    reward: { type: RewardType; state: 'given' | 'pending' | 'cancelled'; percent: number | null; months: number | null; coins: number | null; gift: string | null; when: { year: number; month: number }[] } | null;
  }[];
  discounts: { year: number; month: number; percent: number }[];
  stats: { total: number; waiting: number; trial: number; started: number; declined: number; coins: number };
}

export const referralApi = { me: () => request<MyReferral>('/referrals/me') };

export const STAGE: Record<Stage, { label: string; tone: Tone; step: number }> = {
  new: { label: 'Ariza qoldirdi', tone: 'accent', step: 1 },
  contacted: { label: 'Markaz bog‘landi', tone: 'accent', step: 1 },
  trial: { label: 'Sinov darsida', tone: 'warn', step: 2 },
  studying: { label: 'O‘qiyapti', tone: 'present', step: 3 },
  left: { label: 'O‘qishni to‘xtatgan', tone: 'none', step: 3 },
  declined: { label: 'O‘qishni boshlamadi', tone: 'none', step: 0 },
};

/** "−20%", "+100 coin" or the gift itself. */
export const rewardMark = (r: { type: RewardType; percent?: number | null; coins?: number | null; gift?: string | null }) =>
  r.type === 'discount' ? `−${r.percent}%` : r.type === 'coins' ? `+${r.coins} coin` : r.gift || '';
