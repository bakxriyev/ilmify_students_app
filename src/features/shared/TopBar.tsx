import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { IconButton } from '@/ui/kit';
import { S, T } from '@/ui/theme';
import { t } from '@/lib/i18n';

/** Header for pushed screens and sheets: glass back/close button, title, optional action. */
export function TopBar({ title, subtitle, close, right }: { title: string; subtitle?: string; close?: boolean; right?: ReactNode }) {
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return (
    <View style={styles.bar}>
      <IconButton icon={close ? 'close' : 'chevronLeft'} label={close ? t('Yopish') : t('Orqaga')} onPress={back} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={T.title} numberOfLines={1}>
          {t(title)}
        </Text>
        {subtitle ? (
          <Text style={T.small} numberOfLines={1}>
            {t(subtitle)}
          </Text>
        ) : null}
      </View>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: S.md, marginBottom: S.xs },
});
