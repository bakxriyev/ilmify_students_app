import { router } from 'expo-router';
import { View } from 'react-native';
import { useInbox } from '@/lib/chat';
import { IconButton } from '@/ui/kit';
import { S } from '@/ui/theme';
import { t } from '@/lib/i18n';

/**
 * Chats and notifications, side by side at the top of the home screen.
 * Keeping the inbox here also keeps the chat socket open while the app is in use,
 * so the unread badge and "online" status stay live.
 */
export function HeaderActions({ notices }: { notices: number }) {
  const inbox = useInbox();
  return (
    <View style={{ flexDirection: 'row', gap: S.sm }}>
      <IconButton icon="chat" label={inbox.total ? t('Chatlar, {n} ta yangi xabar', { n: inbox.total }) : t('Chatlar')} badge={inbox.total} onPress={() => router.push('/chats')} />
      <IconButton icon="bell" label={t('Bildirishnomalar')} badge={notices} onPress={() => router.push('/notifications')} />
    </View>
  );
}
