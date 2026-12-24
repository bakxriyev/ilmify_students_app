import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { Platform, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { useMe } from '@/lib/auth';
import { dayKey, dayLabel, monthInText, monthNames } from '@/lib/format';
import { t } from '@/lib/i18n';
import { useLoad } from '@/lib/use-load';
import { referralApi, rewardMark, STAGE, type MyReferral } from '@/features/referral/shared';
import { Glass } from '@/ui/Glass';
import { Icon } from '@/ui/Icon';
import { Button, Empty, ErrorBox, haptic, Loading, Pill, Screen, Section } from '@/ui/kit';
import { C, R, S, T } from '@/ui/theme';

const month = (m: number) => monthNames()[m - 1] ?? '';

/** The student's own invitation: link, reward, friends and how far each has come. */
export default function Referral() {
  const q = useLoad(() => referralApi.me(), [], 5_000);
  const d = q.data;
  return (
    <Screen back title={t('Do‘stni taklif qilish')} refreshing={q.refreshing} onRefresh={q.refresh}>
      {q.loading ? (
        <Loading />
      ) : !d ? (
        <ErrorBox message={q.error ?? ''} onRetry={q.reload} />
      ) : !d.enabled ? (
        <Empty icon="invite" title={t('Taklif tizimi hozir yopiq')} text={t('Markazingiz yoqsa, shu yerda o‘z havolangiz paydo bo‘ladi.')} />
      ) : (
        <>
          <Offer d={d} />
          {d.discounts.length ? (
            <Section title={t('Skidkalaringiz')}>
              <Glass strong style={{ paddingHorizontal: S.lg }}>
                {d.discounts.map((x, i) => (
                  <View key={`${x.year}-${x.month}`} style={[styles.month, i > 0 && styles.line]}>
                    <Text style={[T.head, { flex: 1 }]}>{month(x.month)} {x.year}</Text>
                    <Text style={[T.num, { fontSize: 20, color: C.present }]}>−{x.percent}%</Text>
                  </View>
                ))}
              </Glass>
            </Section>
          ) : null}
          <Friends d={d} />
        </>
      )}
    </Screen>
  );
}

function Offer({ d }: { d: MyReferral }) {
  const { accent } = useMe();
  const [copied, setCopied] = useState(false);
  const r = d.reward;
  const link = d.link ?? '';
  const what =
    r.type === 'discount'
      ? r.months > 1
        ? t('Do‘stingiz o‘qishni boshlasa, {m} oylik to‘lovingiz {p}% dan kamayadi.', { m: r.months, p: r.percent })
        : t('Do‘stingiz o‘qishni boshlasa, bir oylik to‘lovingiz {p}% kamayadi.', { p: r.percent })
      : r.type === 'coins'
        ? t('Do‘stingiz o‘qishni boshlasa, hisobingizga {n} coin tushadi.', { n: r.coins })
        : t('Do‘stingiz o‘qishni boshlasa, bu sovg‘a sizniki.');
  useEffect(() => {
    if (!copied) return;
    const tm = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(tm);
  }, [copied]);
  const copy = () => {
    haptic.tap();
    Clipboard.setStringAsync(link || d.code)
      .then(() => setCopied(true))
      .catch(() => {});
  };
  const share = () => {
    const text = t('Men bilan birga o‘qing! Ariza qoldirish:');
    // Android's share sheet has only a message; on the web a browser without one copies instead.
    Share.share(Platform.OS === 'ios' ? { message: text, url: link } : { message: `${text} ${link}` }).catch(() => Platform.OS === 'web' && copy());
  };
  return (
    <Glass radius={R.xl} strong style={{ padding: S.xl, gap: S.lg }}>
      <View style={{ gap: S.xs }}>
        <Text style={[T.num, { color: accent.deep }, r.type === 'gift' ? { fontSize: 28, lineHeight: 33 } : { fontSize: 46, lineHeight: 52 }]}>{rewardMark(r)}</Text>
        <Text style={[T.body, { fontSize: 17, lineHeight: 23, color: C.ink2 }]}>{what}</Text>
        {r.type === 'discount' && r.max_percent > r.percent ? <Text style={T.small}>{t('Bir nechta do‘st kelsa, skidkalar qo‘shiladi: bir oyda {p}% gacha.', { p: r.max_percent })}</Text> : null}
        {r.note ? <Text style={[T.sub, { color: C.ink, marginTop: S.xs }]}>{r.note}</Text> : null}
      </View>
      <View style={[styles.code, { backgroundColor: accent.soft }]}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[T.small, { color: C.ink2 }]}>{t('Kodingiz')}</Text>
          <Text selectable style={{ fontSize: 22, lineHeight: 28, fontWeight: '800', letterSpacing: 1, color: accent.deep }} numberOfLines={1} adjustsFontSizeToFit>{d.code}</Text>
        </View>
        <Pressable onPress={copy} accessibilityRole="button" accessibilityLabel={link ? t('Havola') : t('Nusxa')} style={({ pressed }) => [styles.copy, pressed && { opacity: 0.6 }]}>
          <Icon name={copied ? 'check' : 'copy'} size={17} color={copied ? C.present : accent.deep} />
          <Text style={{ fontSize: 15, fontWeight: '700', color: copied ? C.present : accent.deep }} accessibilityLiveRegion="polite">{copied ? t('Nusxalandi') : link ? t('Havola') : t('Nusxa')}</Text>
        </Pressable>
      </View>
      {link ? <Button label={t('Do‘stga yuborish')} icon="share" onPress={share} /> : null}
      <View style={{ gap: S.sm + 2 }}>
        {[t('Havolani do‘stingizga yuborasiz, u ariza qoldiradi.'), t('Markaz bog‘lanadi va sinov darsiga chaqiradi.'), t('O‘qishni boshlashi bilan mukofot o‘zi beriladi.')].map((x, i) => (
          <View key={x} style={{ flexDirection: 'row', gap: S.md }}>
            <Text style={{ width: 14, textAlign: 'right', fontSize: 15, lineHeight: 20, fontWeight: '800', color: accent.tint }}>{i + 1}</Text>
            <Text style={[T.sub, { flex: 1 }]}>{x}</Text>
          </View>
        ))}
      </View>
    </Glass>
  );
}

function Friends({ d }: { d: MyReferral }) {
  const { accent } = useMe();
  if (!d.items.length) return <Empty icon="people" title={t('Hali hech kimni taklif qilmagansiz')} text={t('Do‘stingiz havolangiz orqali ariza qoldirsa, uning holati shu yerda ko‘rinadi.')} />;
  return (
    <Section title={t('Do‘stlaringiz')} action={<Text style={[T.small, { fontSize: 15, fontVariant: ['tabular-nums'] }]}>{t('{a} / {b} o‘qiyapti', { a: d.items.filter((x) => x.stage === 'studying').length, b: d.stats.total })}</Text>}>
      <Glass strong style={{ paddingHorizontal: S.lg }}>
        {d.items.map((x, i) => {
          const s = STAGE[x.stage];
          const r = x.reward;
          return (
            <View key={x.id} style={[{ gap: S.sm, paddingVertical: S.md + 2 }, i > 0 && styles.line]}>
              <View style={{ flexDirection: 'row', gap: S.md }}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[T.head, !s.step && { color: C.ink2 }]} numberOfLines={1}>{x.name}</Text>
                  <Text style={T.small} numberOfLines={1}>{[dayLabel(dayKey(new Date(x.stage === 'new' ? x.created_at : x.stage_at))), x.group].filter(Boolean).join(', ')}</Text>
                </View>
                <Pill label={t(s.label)} tone={s.tone} style={{ maxWidth: '55%' }} />
              </View>
              {s.step ? (
                <View style={{ flexDirection: 'row', gap: 6 }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
                  {[1, 2, 3].map((k) => (
                    <View key={k} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: k <= s.step ? (s.step === 3 ? C.present : accent.tint) : 'rgba(14,21,48,0.09)' }} />
                  ))}
                </View>
              ) : null}
              {r ? <Reward r={r} /> : null}
            </View>
          );
        })}
      </Glass>
    </Section>
  );
}

function Reward({ r }: { r: NonNullable<MyReferral['items'][number]['reward']> }) {
  const color = r.state === 'cancelled' ? C.ink3 : r.state === 'pending' ? C.warn : C.present;
  const text =
    r.state === 'cancelled'
      ? t('Mukofot bekor qilingan')
      : r.type === 'discount'
        ? `${t('{p}% skidka', { p: r.percent ?? 0 })}${r.when.length ? `: ${r.when.map((w) => monthInText(month(w.month))).join(', ')}` : ''}`
        : r.type === 'coins'
          ? t('{n} coin berildi', { n: r.coins ?? 0 })
          : r.state === 'pending'
            ? t('Sovg‘angizni markazdan oling: {g}', { g: r.gift ?? '' })
            : t('Sovg‘a topshirildi: {g}', { g: r.gift ?? '' });
  return (
    <View style={{ flexDirection: 'row', gap: 6 }}>
      <Icon name={r.type === 'discount' ? 'percent' : r.type === 'coins' ? 'coin' : 'gift'} size={16} color={color} style={{ marginTop: 2 }} />
      <Text style={{ flex: 1, fontSize: 14, lineHeight: 20, fontWeight: '600', color }}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  line: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line },
  month: { flexDirection: 'row', alignItems: 'center', gap: S.md, minHeight: 52 },
  code: { flexDirection: 'row', alignItems: 'center', gap: S.md, borderRadius: R.md, paddingHorizontal: S.lg, paddingVertical: S.md },
  copy: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 44, paddingHorizontal: S.md, borderRadius: 22, backgroundColor: '#fff' },
});
