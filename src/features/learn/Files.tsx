import { StyleSheet, Text, View } from 'react-native';
import type { UploadFile } from '@/lib/lms';
import { Icon } from '@/ui/Icon';
import { Button } from '@/ui/kit';
import { C, R, S, T } from '@/ui/theme';
import { pickPhotos } from './shared';
import { t } from '@/lib/i18n';

/** Up to six photos from the library or camera. */
export function Files({ files, setFiles }: { files: UploadFile[]; setFiles: (f: UploadFile[]) => void }) {
  const add = async (camera: boolean) => {
    const got = await pickPhotos(camera);
    if (got.length) setFiles([...files, ...got].slice(0, 6));
  };
  return (
    <View style={{ gap: S.sm }}>
      {files.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {files.map((f, i) => (
            <View key={f.uri} style={styles.file}>
              <Icon name="photo" size={14} color={C.ink2} />
              <Text style={[T.small, { maxWidth: 120 }]} numberOfLines={1}>{f.name}</Text>
              <Text onPress={() => setFiles(files.filter((_, j) => j !== i))} accessibilityRole="button" accessibilityLabel={t('Olib tashlash')} style={{ color: C.absent, fontWeight: '800', paddingLeft: 4 }}>×</Text>
            </View>
          ))}
        </View>
      ) : null}
      {files.length < 6 ? (
        <View style={{ flexDirection: 'row', gap: S.sm }}>
          <Button label={t('Rasm')} icon="photo" kind="glass" onPress={() => add(false)} style={{ flex: 1 }} />
          <Button label="Kamera" icon="camera" kind="glass" onPress={() => add(true)} style={{ flex: 1 }} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  file: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 32, paddingHorizontal: S.sm, borderRadius: R.pill, backgroundColor: C.noneSoft },
});
