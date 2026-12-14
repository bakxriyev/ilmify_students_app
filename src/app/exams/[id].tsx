import { useLocalSearchParams } from 'expo-router';
import { ExamResultScreen } from '@/features/exams/Exams';

export default function ExamResult() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ExamResultScreen id={Number(id)} />;
}
