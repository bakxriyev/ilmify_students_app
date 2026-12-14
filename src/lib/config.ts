import Constants from 'expo-constants';

export type Role = 'student' | 'teacher' | 'parent';
export type Variant = Role | 'all';

const extra = (Constants.expoConfig?.extra ?? {}) as { variant?: Variant; apiUrl?: string };

export const VARIANT: Variant = extra.variant ?? 'all';
export const API_URL: string = (process.env.EXPO_PUBLIC_API_URL || extra.apiUrl || 'https://api.ilmify-edu.uz').replace(
  /\/$/,
  '',
);

/** Roles the login screen offers in this build. */
export const ROLES: Role[] = VARIANT === 'all' ? ['student', 'teacher', 'parent'] : [VARIANT];

export const ROLE_LABEL: Record<Role, string> = {
  student: 'O‘quvchi',
  teacher: 'Ustoz',
  parent: 'Ota-ona',
};
