import { useAuth } from '@/lib/auth';
import ParentPayments from './parent/payments';
import StudentPayments from './student/payments';

/** To‘lovlar on the stack, for when Darslar and Coin take its place in the tab bar. */
export default function Payments() {
  const { role } = useAuth();
  return role === 'parent' ? <ParentPayments /> : <StudentPayments />;
}
