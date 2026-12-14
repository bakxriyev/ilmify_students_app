import { Redirect } from 'expo-router';
import { useAuth } from '@/lib/auth';

export default function Index() {
  const { role } = useAuth();
  if (role === 'student') return <Redirect href="/student/home" />;
  if (role === 'teacher') return <Redirect href="/teacher/today" />;
  if (role === 'parent') return <Redirect href="/parent/kids" />;
  return <Redirect href="/login" />;
}
