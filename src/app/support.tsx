import { useAuth } from '@/lib/auth';
import { StudentSupport } from '@/features/support/Student';
import { TeacherSupport } from '@/features/support/Teacher';

/** One address for both sides, so a notification's link is the same for a student and a teacher. */
export default function Support() {
  const { role } = useAuth();
  return role === 'teacher' ? <TeacherSupport /> : <StudentSupport />;
}
