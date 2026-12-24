/* Units, homework, coins and marks: the parts the super admin switches on per center. */
import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { API_URL } from './config';
import { request } from './api';

export const mediaUrl = (p?: string | null) => (p ? (/^https?:/.test(p) ? p : `${API_URL}/${p.replace(/^\//, '')}`) : undefined);

export type HomeworkMode = 'off' | 'simple' | 'units';
export interface Features { coins: boolean; online_payments: boolean; cd_mock: boolean; english_ui?: boolean; speaking?: boolean; speaking_on?: boolean; teacher_survey?: boolean; referral?: boolean; support_booking?: boolean; instagram?: string | null; homework_mode: HomeworkMode; unit_coins: number; unlock_percent: number; branches?: { id: number | string; name: string }[] }

/** The branch a group belongs to, by name; empty until the server lists the center's branches. */
export const branchName = (f: Features | null, g?: { branch_id?: string | number | null } | null) =>
  (g?.branch_id && f?.branches?.find((b) => String(b.id) === String(g.branch_id))?.name) || '';


/** Opened by the super admin and not switched off by the center. */
export const hasSpeaking = (f: Features | null) => !!f?.speaking && f.speaking_on !== false;

let featCache: { at: number; v: Features } | null = null;
/** Forget the switches: the next account may belong to another center. */
export const resetFeatures = () => {
  featCache = null;
};
export async function getFeatures(force = false): Promise<Features | null> {
  if (!force && featCache && Date.now() - featCache.at < 60_000) return featCache.v;
  try {
    const v = await request<Features>('/features/me');
    featCache = { at: Date.now(), v };
    return v;
  } catch {
    return featCache?.v ?? null;
  }
}
/** The center's switches; refreshed when a screen regains focus. */
export function useFeatures() {
  const [f, setF] = useState<Features | null>(featCache?.v ?? null);
  useFocusEffect(
    useCallback(() => {
      let live = true;
      getFeatures().then((v) => live && setF(v));
      return () => {
        live = false;
      };
    }, []),
  );
  return f;
}

/** The switches, read once: `ready` turns true after the first answer (or failure). Tab bars wait for it. */
export function useFeaturesOnce() {
  const [st, setSt] = useState<{ f: Features | null; ready: boolean }>(() => ({ f: featCache?.v ?? null, ready: !!featCache }));
  useEffect(() => {
    let live = true;
    getFeatures().then((v) => live && setSt({ f: v, ready: true }));
    return () => {
      live = false;
    };
  }, []);
  return st;
}

export type Theme = 'green' | 'purple' | 'navy' | 'brown' | 'orange' | 'teal' | 'red' | 'blue';
export type Skill = 'reading' | 'listening' | 'writing' | 'speaking' | 'grammar' | 'vocabulary';
export type TaskType = 'mcq_single' | 'mcq_multi' | 'tfng' | 'gap_fill' | 'short_answer' | 'drag_words' | 'matching' | 'ordering' | 'image_label' | 'writing' | 'speaking';

export const THEME_BG: Record<Theme, string> = {
  green: '#1f9d6b', purple: '#7a4fd6', navy: '#22346b', brown: '#8a5a3c', orange: '#e07a1f', teal: '#138a8a', red: '#d6453d', blue: '#2f6fe0',
};
export const SKILL_LABEL: Record<Skill, string> = { reading: 'Reading', listening: 'Listening', writing: 'Writing', speaking: 'Speaking', grammar: 'Grammar', vocabulary: 'Vocabulary' };

export interface UnitCard {
  id: number; code: string; title: string; subtitle: string; theme: Theme; cover: string | null;
  video_url: string | null; video_title: string | null; film_url: string | null; film_title: string | null;
  date: string; day_type: string; pct: number | null; state: 'locked' | 'open' | 'done'; lock_reason: string | null;
  exercises: number; words: number; words_known: number; video_watched: boolean;
}
export interface Overview {
  mode: HomeworkMode;
  coins_enabled: boolean;
  unlock_percent?: number;
  stats?: { coins: number; ranks: { branch?: { rank: number; total: number }; group?: { rank: number; total: number } } | null; month_avg: number | null; level: string | null; skills: { skill: Skill; pct: number | null }[] };
  units: UnitCard[];
}
export interface WordItem { id: number; word: string; translation: string; definition: string; example: string; image: string | null; known: boolean }
export interface UnitDetail extends Omit<UnitCard, "exercises" | "words"> {
  locked: boolean;
  words?: WordItem[];
  exercises?: { id: number; title: string; skill: Skill; tasks: number; pct: number | null }[];
}
// Content shapes differ per type; the player reads them by type.
export type Content = Record<string, any>;
export interface QState { correct: boolean; answer: unknown; attempts: number; score: number | null; feedback: string | null }
export interface PlayTask { id: number; type: TaskType; type_label: string; title: string; instructions: string; content: Content; keys: string[]; manual: boolean; state: Record<string, QState>; pct: number }
export interface PlayExercise {
  id: number; unit_id: number; title: string; instructions: string; skill: Skill; passage: string; audio: string | null; image: string | null;
  unit: { id: number; code: string; title: string; theme: Theme };
  pct: number;
  tasks: PlayTask[];
}
export interface AnswerResult { results: Record<string, boolean>; correct: Record<string, boolean>; task_pct: number; exercise_pct: number; unit_pct: number | null; coins_earned: number; coins_enabled: boolean }

const q = (o: Record<string, unknown>) => {
  const e = Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== '');
  return e.length ? `?${e.map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join('&')}` : '';
};
const sid = (studentId?: number | string) => (studentId ? { student_id: studentId } : {});

export const lms = {
  overview: (studentId?: number | string) => request<Overview>(`/lms/student/overview${q(sid(studentId))}`),
  unit: (id: number, studentId?: number | string) => request<UnitDetail>(`/lms/student/units/${id}${q(sid(studentId))}`),
  exercise: (id: number, studentId?: number | string) => request<PlayExercise>(`/lms/student/exercises/${id}${q(sid(studentId))}`),
  answer: (taskId: number, answers: Record<string, unknown>) => request<AnswerResult>(`/lms/student/tasks/${taskId}/answer`, { method: 'POST', body: { answers } }),
  submitWriting: (taskId: number, text: string) => request<{ ok: boolean }>(`/lms/student/tasks/${taskId}/submit`, { method: 'POST', body: { text } }),
  markWord: (id: number, known: boolean) => request(`/lms/student/words/${id}`, { method: 'POST', body: { known } }),
  watched: (unitId: number) => request(`/lms/student/units/${unitId}/watched`, { method: 'POST' }),
  studentMarks: (month: string, studentId?: number | string) => request<StudentMarks[]>(`/lms/student/marks${q({ month, ...sid(studentId) })}`),
  marks: (groupId: number | string, month: string) => request<MarksGrid>(`/lms/marks/groups/${groupId}${q({ month })}`),
  reviews: (groupId?: number | string) => request<Review[]>(`/lms/reviews${q({ group_id: groupId })}`),
  review: (b: { task_id: number; student_id: number; score: number; feedback?: string }) => request('/lms/reviews', { method: 'POST', body: b }),
  schedule: (groupId: number | string, month: string) => request<{ lessons: LessonDay[]; homework_mode: HomeworkMode }>(`/lms/schedule/groups/${groupId}${q({ month })}`),
};

export interface LessonDay { id: number; date: string; start_time: string | null; day_type: string; unit: { id: number; code: string; title: string } | null }
export interface MarkLesson { id: number; date: string; day_type: string; unit: { id: number; code: string; title: string } | null; future: boolean }
export interface MarkCell { lesson_id: number; present: boolean | null; hw?: number | null }
export interface MarksGrid {
  group: { id: number; name: string }; month: string; mode: HomeworkMode; unlock_percent: number;
  lessons: MarkLesson[];
  rows: { student: { id: number; first_name: string; last_name: string; photo: string | null }; cells: MarkCell[]; avg: number | null; mocks?: import('./mock').MockMark[] }[];
}
export interface StudentMarks {
  group: { id: number; name: string }; month: string; mode: HomeworkMode; lessons: MarkLesson[]; cells: MarkCell[]; avg: number | null; group_avg: number | null;
  /** The whole group's homework results (every student sees everyone's percent). */
  rows?: { student_id: number; avg: number | null; cells: { lesson_id: number; hw?: number | null }[] }[];
}
export interface Review {
  student: { id: number; first_name: string; last_name: string; photo: string | null };
  group: { id: number; name: string };
  unit: { id: number; code: string; title: string };
  exercise_title: string;
  task: { id: number; type: 'writing' | 'speaking'; title: string; prompt: string; min_words: number };
  answer: { text?: string; words?: number; audio?: string; seconds?: number };
  submitted_at: string;
}

/* ---------------------------------------------------------------- coins */
export interface Product { id: number; name: string; category: string | null; description: string | null; image: string | null; price: number; stock: number; active: boolean }
export interface Order { id: number; product_id: number; product_name: string; price: number; status: 'pending' | 'delivered' | 'cancelled'; note: string | null; created_at: string; image?: string | null }
export interface CoinsMe {
  enabled: boolean; balance: number; earned: number; spent: number;
  ranks: { branch?: { rank: number; total: number }; group?: { rank: number; total: number } } | null;
  history: { id: number; delta: number; reason: string; type: string; created_at: string }[];
}
export type RankScope = 'all' | 'branch' | 'group';
export interface RankRow { place: number | null; student_id: number; first_name: string; last_name: string; photo: string | null; group: string; score: number; me: boolean }
export interface Ranking {
  scope: RankScope; branch_id: number | null; group_id: number | null; total: number;
  branches: { id: number; name: string; mine: boolean }[];
  groups: { id: number; name: string }[];
  me: (Partial<RankRow> & { place: number | null; score: number; listed: boolean; balance: number }) | null;
  items: RankRow[];
}

export const coinsApi = {
  me: (studentId?: number | string) => request<CoinsMe>(`/coins/me${q(sid(studentId))}`),
  market: (studentId?: number | string) => request<{ enabled: boolean; balance: number; categories: string[]; products: Product[] }>(`/coins/market${q(sid(studentId))}`),
  buy: (productId: number, studentId?: number | string) => request<Order>('/coins/market/buy', { method: 'POST', body: { product_id: productId, ...sid(studentId) } }),
  orders: (studentId?: number | string) => request<Order[]>(`/coins/orders${q(sid(studentId))}`),
  ranking: (o: { scope: RankScope; branch_id?: number; group_id?: number }, studentId?: number | string) => request<Ranking>(`/coins/ranking${q({ ...o, ...sid(studentId) })}`),
  grant: (studentId: number, amount: number, reason: string) => request<{ balance: number }>('/coins/grant', { method: 'POST', body: { student_id: studentId, amount, reason } }),
};

export interface Attachment { name: string; url: string; type: string; size: number }
export interface Submission { id: number; assignment_id: number; student_id: number; text: string; attachments: Attachment[]; status: 'submitted' | 'reviewed' | 'returned'; grade: number | null; feedback: string | null; submitted_at: string }
export interface Assignment {
  id: number; group_id: number; lesson_id: number | null; title: string; body: string; attachments: Attachment[]; due_at: string | null; created_at: string;
  lesson_date?: string; group_name?: string; teacher?: string | null;
  stats?: { submitted: number; reviewed: number; students: number };
  my?: { id: number; status: Submission['status']; grade: number | null; submitted_at: string } | null;
  submission?: Submission | null;
  students?: { student: { id: number; first_name: string; last_name: string; photo: string | null }; submission: Submission | null }[];
}

/** A picked photo or file, as React Native's FormData wants it. */
export type UploadFile = { uri: string; name: string; type: string };

export const homework = {
  mine: (studentId?: number | string) => request<{ mode: HomeworkMode; items: Assignment[] }>(`/homework/student${q(sid(studentId))}`),
  detail: (id: number, studentId?: number | string) => request<Assignment>(`/homework/${id}${q(sid(studentId))}`),
  submit: (id: number, text: string, files: UploadFile[]) => {
    const f = new FormData();
    f.append('text', text);
    for (const x of files) f.append('files', x as unknown as Blob);
    return request<Submission>(`/homework/${id}/submit`, { method: 'POST', form: f });
  },
  byGroup: (groupId: number | string) => request<Assignment[]>(`/homework/groups/${groupId}`),
  inbox: () => request<(Submission & { assignment_title: string; group_name: string; student: { id: number; first_name: string; last_name: string } })[]>('/homework/inbox'),
  create: (b: { lesson_id: number; title: string; body?: string; files?: UploadFile[] }) => {
    const f = new FormData();
    f.append('lesson_id', String(b.lesson_id));
    f.append('title', b.title);
    if (b.body) f.append('body', b.body);
    for (const x of b.files || []) f.append('files', x as unknown as Blob);
    return request<Assignment>('/homework', { method: 'POST', form: f });
  },
  review: (subId: number, b: { status: 'reviewed' | 'returned'; grade?: number; feedback?: string }) => request<Submission>(`/homework/submissions/${subId}/review`, { method: 'POST', body: b }),
};

const pad = (n: number) => String(n).padStart(2, '0');
/** Local calendar date, YYYY-MM-DD (not UTC: Tashkent is +5). */
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const monthOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
export const ddmm = (d?: string | null) => (d ? new Date(d.length === 10 ? `${d}T00:00:00` : d).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' }) : '—');
export const youtubeId = (url?: string | null) => (url ? /(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{11})/.exec(url)?.[1] ?? null : null);
