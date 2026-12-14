/* IELTS CD mock for students and parents: book an exam day and a speaking time, read results. */
import { request } from './api';

export type MockSkill = 'listening' | 'reading' | 'writing';
export interface Bands {
  listening_raw: number | null;
  reading_raw: number | null;
  listening: number | null;
  reading: number | null;
  writing: number | null;
  writing_task1: number | null;
  writing_task2: number | null;
  speaking: number | null;
  overall: number | null;
}
export interface OpenSession { id: number; title: string; starts_at: string; price: number; seats: number; left: number; my_booking_id: number | null }
export interface MyExam {
  booking_id: number;
  title: string;
  starts_at: string;
  status: 'scheduled' | 'live' | 'finished' | 'cancelled';
  paid: boolean;
  price: number;
  speaking: { id: number; at: string; room: string } | null;
  results_at: string | null;
  /** False when the student never sat the exam (absent). */
  submitted: boolean;
  published: boolean;
  result: Bands | null;
}
export interface Slot { id: number; starts_at: string; minutes: number; room: string }
export interface ExamDetail {
  booking_id: number;
  name: string;
  title: string;
  starts_at: string;
  results_at: string | null;
  published: boolean;
  result: Bands;
  questions: Question[];
  groups: QGroup[];
  parts: { skill: MockSkill; part: number; title: string; passage: string; audio: string | null }[];
  writing: { task: number; prompt: string; image: string | null; min_words: number; answer: string; words: number; score: { ta: number; cc: number; lr: number; gra: number; band: number; feedback: string } | null }[];
  speaking: { id: number; at: string; score: { fc: number; lr: number; gra: number; p: number; band: number; feedback: string } | null } | null;
}
export interface Option { key: string; text: string }
/** One marked question: what it asked (the line around a gap, a statement, a stem) and both answers. */
export interface Question { skill: MockSkill; part: number; n: number; given: string; correct: string; ok: boolean; g: number; text: string; options?: Option[] }
/** A question group: its numbers, instructions and the option list its questions share. */
export interface QGroup { skill: MockSkill; part: number; from: number; to: number; type: string; instructions: string; options: Option[]; image: string | null; word_limit: string }
/** One mock in a journal month; bands stay null until results are released (staff see them earlier). */
export interface MockMark { booking_id: number; date: string; title: string; overall: number | null; listening: number | null; reading: number | null; writing: number | null; speaking: number | null; published: boolean }

const sq = (studentId?: number | string) => (studentId ? `?student_id=${encodeURIComponent(String(studentId))}` : '');

export const mock = {
  open: (studentId?: number | string) => request<OpenSession[]>(`/mock/open${sq(studentId)}`),
  my: (studentId?: number | string) => request<MyExam[]>(`/mock/my${sq(studentId)}`),
  book: (sessionId: number, studentId?: number | string) => request<{ id: number; price: number }>(`/mock/sessions/${sessionId}/book`, { method: 'POST', body: { student_id: studentId ? Number(studentId) : undefined } }),
  cancel: (bookingId: number) => request<{ ok: boolean }>(`/mock/my/${bookingId}/cancel`, { method: 'POST' }),
  slots: (studentId?: number | string) => request<Slot[]>(`/mock/speaking/open${sq(studentId)}`),
  bookSpeaking: (slotId: number, bookingId: number) => request<{ ok: boolean }>(`/mock/speaking/slots/${slotId}/book`, { method: 'POST', body: { booking_id: bookingId } }),
  cancelSpeaking: (speakingId: number) => request<{ ok: boolean }>(`/mock/speaking/${speakingId}`, { method: 'DELETE' }),
  exam: (bookingId: number) => request<ExamDetail>(`/mock/exam/${bookingId}`),
};

export const band = (v: number | null | undefined) => (v === null || v === undefined ? '—' : Number(v).toFixed(1));

const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
const WEEK = ['yakshanba', 'dushanba', 'seshanba', 'chorshanba', 'payshanba', 'juma', 'shanba'];

/** A moment on the Tashkent wall clock (UTC+5), whatever the phone's zone. */
export function tk(iso: string) {
  const d = new Date(new Date(iso).getTime() + 5 * 3600_000);
  return {
    n: d.getUTCDate(),
    month: MONTHS[d.getUTCMonth()],
    day: `${d.getUTCDate()}-${MONTHS[d.getUTCMonth()]}`,
    week: WEEK[d.getUTCDay()],
    time: `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`,
    key: d.toISOString().slice(0, 10),
  };
}
export const when = (iso?: string | null) => (iso ? `${tk(iso).day}, ${tk(iso).time}` : '—');
