import { request, type ID } from './api';

/** A way to pay that the center's admin switched on. */
export interface PayMethod {
  id: number;
  provider: 'payme' | 'click' | 'uzum' | 'paynet' | 'card';
  /** redirect: the provider's payment page; account: the payer types the student's number in the provider's app; card: transfer + screenshot. */
  kind: 'redirect' | 'account' | 'card';
  title: string;
  test_mode?: boolean;
  account?: string;
  card_number?: string;
  card_holder?: string;
  bank?: string | null;
  instructions?: string | null;
}

export interface Proof {
  id: number;
  amount: number;
  image: string;
  note: string | null;
  status: 'pending' | 'approved' | 'rejected';
  reject_reason: string | null;
  created_at: string;
}

export interface Checkout {
  order_id: number;
  amount: number;
  provider: 'payme' | 'click';
  url: string;
}

export const payApi = {
  methods: (studentId: ID) => request<PayMethod[]>(`/online-payments/methods?student_id=${studentId}`),
  checkout: (body: { student_id: number; method_id: number; items?: { group_id: number; month: number; year: number }[]; return_url?: string }) =>
    request<Checkout>('/online-payments/checkout', { method: 'POST', body }),
  order: (id: number) => request<{ id: number; status: 'pending' | 'paid' | 'cancelled'; amount: number }>(`/online-payments/orders/${id}`),
  proofs: (studentId: ID) => request<Proof[]>(`/online-payments/proofs?student_id=${studentId}`),
  sendProof: (form: FormData) => request<Proof>('/online-payments/proofs', { method: 'POST', form }),
};

/** 8600123456789012 → "8600 1234 5678 9012" */
export const cardGroups = (n?: string) => (n || '').replace(/\D/g, '').replace(/(\d{4})(?=\d)/g, '$1 ');

/** Each provider's own colour, used for its mark in the method list. */
export const BRAND: Record<PayMethod['provider'], { color: string; soft: string; mark: string }> = {
  payme: { color: '#00A3B4', soft: '#DDF6F8', mark: 'P' },
  click: { color: '#0072FF', soft: '#E0EDFF', mark: 'C' },
  uzum: { color: '#7000FF', soft: '#EEE2FF', mark: 'U' },
  paynet: { color: '#1F9D55', soft: '#DFF3E8', mark: 'PN' },
  card: { color: '#0E1530', soft: '#E6E9F2', mark: '' },
};
