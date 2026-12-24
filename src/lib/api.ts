import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { API_URL, type Role } from './config';
import { storage } from './storage';

/* ------------------------------------------------------------------ types */

export type ID = string | number;

export interface Teacher {
  id: string;
  first_name: string;
  last_name: string;
  phone_number: string;
  gmail?: string | null;
  photo: string | null;
  teacher_type?: string;
  center_id?: string | number;
  center?: Center | null;
}

export interface Center {
  id: string | number;
  name: string;
  logo: string | null;
  location: string | null;
  phone: string | null;
}

export interface Room {
  id: string;
  name: string;
  capacity?: number;
}

export interface Lesson {
  id: string;
  group_id?: string;
  date: string;
  time?: string | null;
  start_time: string | null;
  end_time: string | null;
  parity?: string | null;
  room?: Room | null;
}

export interface Group {
  id: string;
  name: string;
  teacher_id: string | null;
  support_teacher_id: string | null;
  monthly_price?: string | number | null;
  parity?: string | null;
  weekdays?: string | number[] | null;
  closed_at?: string | null;
  branch_id?: string | number | null;
  room?: Room | null;
  mainTeacher?: Teacher | null;
  supportTeacher?: Teacher | null;
  lessons?: Lesson[];
  student_count?: number;
}

export interface GroupStudentLink {
  id: string;
  group_id: string;
  student_id: string;
  joined_date: string | null;
  left_date: string | null;
  is_trial?: boolean;
  group?: Group;
}

export interface Student {
  id: string;
  first_name: string;
  last_name: string;
  age?: number | null;
  phone_number: string;
  photo: string | null;
  group_id?: string | null;
  center_id?: string | number;
  center?: Center | null;
  group?: Group | null;
  group_students?: GroupStudentLink[];
}

export interface Parent {
  id: string;
  first_name: string;
  last_name: string;
  phone_number: string;
  photo: string | null;
  children_count?: number;
}

export type User = Student | Teacher | Parent;

export interface Session {
  role: Role;
  token: string;
  refresh?: string;
  deviceId?: string;
  user: User;
}

export interface MonthlyGrid {
  lessons: { id: string; date: string; start_time: string | null; end_time: string | null }[];
  /** lesson_id → student_id → mark */
  attendance: Record<string, Record<string, { is_present: boolean; reason?: string }>> | [];
  student_join_dates: Record<string, string>;
}

export interface Debt {
  month: number;
  year: number;
  group_id: number;
  group_name: string;
  amount: number;
  status: 'unpaid' | 'partial' | string;
  paid_amount?: number;
  month_name: string;
}

export interface PaidPayment {
  id: string;
  month: number;
  year: number;
  group_id: number;
  group_name: string;
  amount: number;
  status: string;
  paid_at: string | null;
  payment_type: string | null;
  month_name: string;
}

export interface DebtsResponse {
  debts: Debt[];
  paid_payments: PaidPayment[];
  total_debt: number;
  paid_total: number;
  student_groups: { id: number; name: string }[];
}

export interface GroupPaymentRow {
  student: { id: string; first_name: string; last_name: string; phone_number: string };
  status: 'paid' | 'unpaid' | 'partial' | string;
  paid_amount: number;
  debt: number;
  effective_price: number;
  overdue_days?: number;
}

export interface TeacherGroups {
  teacher_id: number;
  main_groups: Group[];
  support_groups: Group[];
  total_groups: number;
}

export interface Salary {
  percentage: number;
  total_payments: number;
  total_expected: number;
  salary: number;
  total_students: number;
  total_groups: number;
  paid_students: number;
  unpaid_students: number;
  groups: {
    group_id: number;
    group_name: string;
    monthly_price: number;
    total: number;
    expected: number;
    total_students: number;
    paid_students: number;
    unpaid_students: number;
  }[];
}

export interface CenterLocation {
  id: string;
  name: string;
  latitude: string;
  longitude: string;
  radius: number;
  address: string | null;
}

export interface CheckRecord {
  id: string;
  check_in: string | null;
  check_out: string | null;
  distance: string | null;
  status: string;
  date: string;
  selfie: string | null;
}

export interface Notice {
  id: number;
  title: string;
  description: string;
  image: string | null;
  /** In-app path the notice points to, e.g. /exams/12 for a mock result. */
  link?: string | null;
  is_read: boolean;
  createdAt: string;
}

/** A center's news post; see lib/feed. */
export type { News as NewsItem } from './feed';

export interface LeaderRow {
  student_id?: string | number;
  coins?: number;
  scores?: number;
  student?: { id: string; first_name: string; last_name: string; photo: string | null };
  [k: string]: unknown;
}

/* --------------------------------------------------------------- session */

const KEY = 'ilmify.session.v1';
let current: Session | null = null;
let onExpired: (() => void) | null = null;

export const session = {
  get: () => current,
  async load(): Promise<Session | null> {
    const raw = await storage.get(KEY);
    if (!raw) return null;
    try {
      current = JSON.parse(raw) as Session;
    } catch {
      current = null;
    }
    return current;
  },
  async save(s: Session | null) {
    current = s;
    if (s) await storage.set(KEY, JSON.stringify(s));
    else await storage.remove(KEY);
  },
  onExpired(fn: (() => void) | null) {
    onExpired = fn;
  },
};

/* ----------------------------------------------------------------- fetch */

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

const KNOWN: Record<string, string> = {
  'Teacher not found': 'Bu raqam bilan ustoz topilmadi',
  'Password incorrect': "Parol noto'g'ri",
  'Telefon raqam yoki parol notogri': "Telefon raqam yoki parol noto'g'ri",
};

function humanize(msg: unknown, status: number): string {
  const text = Array.isArray(msg) ? msg.join(', ') : typeof msg === 'string' ? msg : '';
  if (KNOWN[text]) return KNOWN[text];
  if (text && !/^(Cannot|Internal|Unexpected|Http)/i.test(text)) return text;
  if (status === 401) return 'Sessiya tugadi. Qaytadan kiring.';
  if (status === 403) return "Bu bo'limga ruxsatingiz yo'q.";
  if (status === 404) return "Ma'lumot topilmadi.";
  if (status === 429) return "Juda ko'p urinish. Birozdan keyin qayta urinib ko'ring.";
  if (status >= 500) return "Serverda xatolik. Birozdan keyin qayta urinib ko'ring.";
  return "Nimadir xato ketdi. Qayta urinib ko'ring.";
}

let refreshing: Promise<boolean> | null = null;

async function refreshStudent(): Promise<boolean> {
  const s = current;
  if (!s || s.role !== 'student' || !s.refresh) return false;
  refreshing ??= (async () => {
    try {
      const r = await fetch(`${API_URL}/api/student-auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: s.refresh }),
      });
      if (!r.ok) return false;
      const data = await r.json();
      if (!data?.access_token) return false;
      await session.save({ ...s, token: data.access_token });
      return true;
    } catch {
      return false;
    } finally {
      setTimeout(() => (refreshing = null), 0);
    }
  })();
  return refreshing;
}

/** Tells the server this is the phone app (the admin's "Kirishlar" report). The web preview sends nothing. */
const CLIENT: Record<string, string> = Platform.OS === 'web' ? {} : { 'x-ilmify-app': `${Platform.OS}/${Constants.expoConfig?.version ?? '1'}` };

type Opts = { method?: string; body?: unknown; auth?: boolean; form?: FormData; retry?: boolean };

export async function request<T>(path: string, opts: Opts = {}): Promise<T> {
  const { method = 'GET', body, auth = true, form, retry = true } = opts;
  const headers: Record<string, string> = { Accept: 'application/json', ...CLIENT };
  if (!form && body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth && current?.token) headers.Authorization = `Bearer ${current.token}`;

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: form ?? (body !== undefined ? JSON.stringify(body) : undefined),
    });
  } catch {
    throw new ApiError("Internet aloqasi yo'q yoki server javob bermayapti.", 0);
  }

  if (res.status === 401 && auth && retry) {
    if (await refreshStudent()) return request<T>(path, { ...opts, retry: false });
    onExpired?.();
  }

  const text = await res.text();
  let data: any = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }
  if (!res.ok) throw new ApiError(humanize(data?.message, res.status), res.status);
  return data as T;
}

/** Only what the app shows; the Keychain/Keystore entry must stay small (< 2 KB). */
export function slimUser(u: any): User {
  const c = u?.center;
  return {
    id: String(u?.id),
    first_name: u?.first_name ?? '',
    last_name: u?.last_name ?? '',
    phone_number: u?.phone_number ?? '',
    photo: u?.photo ?? null,
    center_id: u?.center_id,
    center: c ? { id: c.id, name: c.name, logo: null, location: null, phone: c.phone ?? null } : undefined,
    teacher_type: u?.teacher_type,
  } as User;
}

/* ------------------------------------------------------------- endpoints */

const ym = (d: Date) => ({ year: d.getFullYear(), month: d.getMonth() + 1 });

export const api = {
  /* auth */
  async login(role: Role, phone_number: string, password: string): Promise<Session> {
    const body = { phone_number, password };
    if (role === 'student') {
      const d = await request<any>('/api/student-auth/login', { method: 'POST', body, auth: false });
      return { role, token: d.access_token, refresh: d.refresh_token, deviceId: d.device_id, user: slimUser(d.student) };
    }
    if (role === 'teacher') {
      const d = await request<any>('/teachers/login', { method: 'POST', body, auth: false });
      return { role, token: d.access_token, user: slimUser(d.teacher) };
    }
    const d = await request<any>('/parents/login', { method: 'POST', body, auth: false });
    return { role, token: d.access_token, user: slimUser(d.parent) };
  },
  logoutStudent: () => request('/api/student-auth/logout', { method: 'POST', retry: false }),

  /* people */
  student: (id: ID) => request<Student>(`/students/${id}`),
  teacher: (id: ID) => request<Teacher>(`/teachers/${id}`),
  parent: (id: ID) => request<Parent>(`/parents/${id}`),
  children: (parentId: ID) => request<Student[]>(`/parents/${parentId}/children`),

  changePassword: (role: Role, id: ID, password: string) => {
    const base = role === 'student' ? 'students' : role === 'teacher' ? 'teachers' : 'parents';
    return request(`/${base}/${id}/password`, { method: 'PUT', body: { password } });
  },

  /* lessons & attendance */
  lessons: (groupId: ID) => request<Lesson[]>(`/lessons/group/${groupId}`),
  monthly: (groupId: ID, d: Date) => {
    const { year, month } = ym(d);
    return request<MonthlyGrid>(`/attendances/group/${groupId}/monthly?year=${year}&month=${month}`);
  },
  todayStatus: () => request<Record<string, 'marked' | 'partial' | 'unmarked' | string>>('/attendances/today-status'),
  markAttendance: (lesson_id: number, attendance: { student_id: number; is_present: boolean; reason?: string }[]) =>
    request('/attendances/lesson', { method: 'POST', body: { lesson_id, attendance } }),

  /* groups (teacher) */
  teacherGroups: (teacherId: ID) => request<TeacherGroups>(`/teachers/${teacherId}/groups`),
  group: (groupId: ID) => request<Group>(`/groups/${groupId}`),
  groupStudents: (groupId: ID) =>
    request<{ groupId: number; students: Student[] }>(`/groups/${groupId}/students`).then((r) => r.students ?? []),
  groupPayments: (groupId: ID, d: Date) => {
    const { year, month } = ym(d);
    return request<GroupPaymentRow[]>(`/payments/groups/${groupId}?month=${month}&year=${year}`);
  },

  /* money */
  debts: (studentId: ID) => request<DebtsResponse>(`/payments/debts/${studentId}`),
  salary: (teacherId: ID, d: Date) => {
    const { year, month } = ym(d);
    return request<Salary | null>(`/teacher-commissions/salaries?month=${month}&year=${year}&teacher_id=${teacherId}`);
  },
  salaryVisible: () =>
    request<{ salary_visible: boolean }>('/education-centers/settings/salary-visibility')
      .then((r) => r.salary_visible !== false)
      .catch(() => true),

  /* teacher check-in */
  centerLocation: () => request<CenterLocation>('/teacher-attendance/my-center-location'),
  myRecords: (limit = 10) =>
    request<{ data: CheckRecord[] }>(`/teacher-attendance/my-records?limit=${limit}`).then((r) => r.data ?? []),
  checkIn: (form: FormData) => request<CheckRecord>('/teacher-attendance/check-in', { method: 'POST', form }),
  checkOut: (latitude: number, longitude: number) =>
    request<CheckRecord>('/teacher-attendance/check-out', { method: 'POST', body: { latitude, longitude } }),

  /* coins */
  coins: (studentId: ID) => request<{ coins: number; scores: number }>(`/student-coins/balance/${studentId}`),
  leaderboard: () => request<LeaderRow[]>('/student-coins/leaderboard'),

  /* feed */
  news: () => request<import('./feed').News[]>('/news').catch(() => [] as import('./feed').News[]),
  notices: (userId: ID, role: Role) =>
    request<{ data: Notice[] }>(`/notifications/user/${userId}?role=${role}`).then((r) => r.data ?? []),
  readNotice: (id: number) => request(`/notifications/${id}/read`, { method: 'PATCH' }),
  readAllNotices: (userId: ID, role: Role) => request(`/notifications/read-all/${userId}?role=${role}`, { method: 'PATCH' }),
};

/* ------------------------------------------------------------------ urls */

export function fileUrl(name: string | null | undefined, folder: string): string | undefined {
  if (!name) return undefined;
  if (/^https?:\/\//.test(name)) return name;
  if (name.startsWith('/')) return `${API_URL}${name}`;
  return `${API_URL}/uploads/${folder}/${name}`;
}
