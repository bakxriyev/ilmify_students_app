import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import * as Linking from 'expo-linking';
import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { api, type Debt } from '@/lib/api';
import { money } from '@/lib/format';
import { BRAND, cardGroups, payApi, type PayMethod } from '@/lib/pay';
import { useLoad } from '@/lib/use-load';
import { Glass } from '@/ui/Glass';
import { Icon } from '@/ui/Icon';
import { Button, Empty, ErrorBox, haptic, Loading, Pill, Screen, Section, useAccent } from '@/ui/kit';
import { C, R, S, T } from '@/ui/theme';
import { t } from '@/lib/i18n';

const key = (d: Pick<Debt, 'group_id' | 'month' | 'year'>) => `${d.group_id}-${d.year}-${d.month}`;
const APP_NAME: Record<string, string> = { uzum: 'Uzum Bank', paynet: 'Paynet' };

type Done = { kind: 'paid'; amount: number } | { kind: 'sent'; amount: number } | null;

/** Paying a student's debt: Payme/Click page, Uzum/Paynet by account number, or a card transfer with a screenshot. */
export default function Pay() {
  const { student, name } = useLocalSearchParams<{ student: string; name?: string }>();
  const studentId = Number(student);
  const accent = useAccent();
  const q = useLoad(() => Promise.all([api.debts(studentId), payApi.methods(studentId)]), [studentId]);
  const [debts, methods] = q.data ?? [null, null];

  const owed = useMemo(() => [...(debts?.debts ?? [])].filter((d) => d.amount > 0).sort((a, b) => a.year - b.year || a.month - b.month), [debts]);
  const [picked, setPicked] = useState<Set<string> | null>(null);
  const chosen = picked ?? new Set(owed.map(key));
  const total = owed.filter((d) => chosen.has(key(d))).reduce((s, d) => s + d.amount, 0);

  const [methodId, setMethodId] = useState<number | null>(null);
  const method = methods?.find((m) => m.id === methodId) ?? methods?.[0] ?? null;

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [waiting, setWaiting] = useState<number | null>(null); // order id being checked
  const [done, setDone] = useState<Done>(null);

  // card transfer
  const [amount, setAmount] = useState('');
  const [shot, setShot] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [note, setNote] = useState('');
  const amountValue = Number((amount || String(total)).replace(/\D/g, '')) || 0;

  const toggle = (d: Debt) => {
    haptic.tap();
    const next = new Set(chosen);
    if (next.has(key(d))) next.delete(key(d));
    else next.add(key(d));
    setPicked(next);
  };

  /* -------- Payme / Click: open their page, then ask the server until the money is booked */
  const alive = useRef(true);
  useEffect(() => () => void (alive.current = false), []);
  const poll = async (orderId: number) => {
    setWaiting(orderId);
    for (let i = 0; i < 12 && alive.current; i++) {
      try {
        const o = await payApi.order(orderId);
        if (o.status === 'paid') {
          haptic.success();
          setWaiting(null);
          setDone({ kind: 'paid', amount: o.amount });
          return;
        }
        if (o.status === 'cancelled') break;
      } catch {
        /* keep trying */
      }
      await new Promise((r) => setTimeout(r, 2500));
    }
  };

  const payRedirect = async (m: PayMethod) => {
    setError(null);
    setBusy(true);
    try {
      const items = owed.filter((d) => chosen.has(key(d))).map((d) => ({ group_id: d.group_id, month: d.month, year: d.year }));
      const r = await payApi.checkout({ student_id: studentId, method_id: m.id, items, return_url: Linking.createURL('/pay', { queryParams: { student: String(studentId) } }) });
      if (Platform.OS === 'web') window.open(r.url, '_blank', 'noopener');
      else await WebBrowser.openBrowserAsync(r.url, { presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET });
      poll(r.order_id);
    } catch (e) {
      setError(e instanceof Error ? e.message : t('To‘lovni boshlab bo‘lmadi'));
    } finally {
      setBusy(false);
    }
  };

  const pickShot = async () => {
    haptic.tap();
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (!res.canceled && res.assets?.[0]) setShot(res.assets[0]);
  };

  const sendProof = async (m: PayMethod) => {
    if (!shot) return;
    setError(null);
    setBusy(true);
    try {
      const form = new FormData();
      form.append('student_id', String(studentId));
      form.append('method_id', String(m.id));
      form.append('amount', String(amountValue));
      if (note.trim()) form.append('note', note.trim());
      const fileName = shot.fileName || `chek-${Date.now()}.jpg`;
      if (Platform.OS === 'web') {
        const blob = (shot as { file?: File }).file ?? (await (await fetch(shot.uri)).blob());
        form.append('file', blob, fileName);
      } else {
        form.append('file', { uri: shot.uri, name: fileName, type: shot.mimeType || 'image/jpeg' } as unknown as Blob);
      }
      await payApi.sendProof(form);
      haptic.success();
      setDone({ kind: 'sent', amount: amountValue });
    } catch (e) {
      setError(e instanceof Error ? e.message : t('Yuborib bo‘lmadi'));
    } finally {
      setBusy(false);
    }
  };

  /* ------------------------------------------------------------- render */
  if (done) return <DoneView done={done} name={name} />;

  const footer = !method || q.loading ? null : method.kind === 'redirect' ? (
    <Button
      label={waiting ? t('To‘lov tekshirilmoqda…') : t('{m} orqali to‘lash · {s}', { m: method.title, s: `${money(total)} ${t('so‘m')}` })}
      loading={busy || !!waiting}
      disabled={total <= 0}
      onPress={() => payRedirect(method)}
    />
  ) : method.kind === 'card' ? (
    <Button label={t('Skrinshotni yuborish')} icon="send" loading={busy} disabled={!shot || amountValue < 1000} onPress={() => sendProof(method)} />
  ) : null;

  return (
    <Screen back title={t('To‘lov')} subtitle={name || undefined} footer={footer}>
      {q.loading ? (
        <Loading />
      ) : q.error && !q.data ? (
        <ErrorBox message={q.error} onRetry={q.reload} />
      ) : !methods?.length ? (
        <Glass style={{ padding: S.lg }}>
          <Empty icon="wallet" title={t('Onlayn to‘lov hali ulanmagan')} text={t('O‘quv markazingiz to‘lov usullarini qo‘shgach, shu yerdan to‘lay olasiz.')} />
        </Glass>
      ) : (
        <>
          {owed.length ? (
            // The first card overlaps the coloured header, so its title lives inside it.
            <Glass strong style={{ paddingHorizontal: S.lg }}>
                <Text style={[T.small, styles.cardTitle]}>{t('QAYSI OYLAR UCHUN')}</Text>
                {owed.map((d, i) => {
                  const on = chosen.has(key(d));
                  return (
                    <Pressable
                      key={key(d)}
                      onPress={() => toggle(d)}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: on }}
                      accessibilityLabel={`${d.month_name} ${d.year}, ${money(d.amount)} ${t('so‘m')}`}
                      style={({ pressed }) => [styles.debtRow, i < owed.length - 1 && styles.line, pressed && { opacity: 0.6 }]}>
                      <View style={[styles.check, on && { backgroundColor: accent.tint, borderColor: accent.tint }]}>
                        {on ? <Icon name="check" size={14} color="#fff" /> : null}
                      </View>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={T.head} numberOfLines={1}>{`${d.month_name} ${d.year}`}</Text>
                        <Text style={T.small} numberOfLines={1}>{d.group_name}{d.status === 'partial' ? ' · qolgan qismi' : ''}</Text>
                      </View>
                      <Text style={[T.num, { fontSize: 16 }]}>{money(d.amount)}</Text>
                    </Pressable>
                  );
                })}
                <View style={styles.totalRow}>
                  <Text style={T.sub}>Jami</Text>
                  <Text style={[T.num, { fontSize: 22, color: accent.deep }]}>
                    {money(total)} <Text style={{ fontSize: 14 }}>{t('so‘m')}</Text>
                  </Text>
                </View>
            </Glass>
          ) : (
            <Glass style={{ padding: S.lg, flexDirection: 'row', alignItems: 'center', gap: S.md }}>
              <Icon name="checkCircle" size={22} color={C.present} />
              <Text style={[T.sub, { flex: 1 }]}>{t('Qarzdorlik yo‘q. Keyingi oylar uchun oldindan to‘lashingiz mumkin.')}</Text>
            </Glass>
          )}

          <Section title={t('To‘lov usuli')}>
            <Glass style={{ paddingHorizontal: S.lg }}>
              {methods.map((m, i) => (
                <MethodRow key={m.id} m={m} on={m.id === method?.id} last={i === methods.length - 1} onPress={() => { haptic.tap(); setError(null); setMethodId(m.id); }} />
              ))}
            </Glass>
          </Section>

          {method ? (
            <Animated.View key={method.id} entering={FadeIn.duration(180)}>
              {method.kind === 'redirect' ? (
                <RedirectNote m={method} waiting={waiting} onCheck={() => waiting && poll(waiting)} />
              ) : method.kind === 'account' ? (
                <AccountSteps m={method} total={total} />
              ) : (
                <CardTransfer
                  m={method}
                  amount={amount}
                  placeholder={money(total)}
                  onAmount={setAmount}
                  shot={shot}
                  onPick={pickShot}
                  note={note}
                  onNote={setNote}
                />
              )}
            </Animated.View>
          ) : null}

          {error ? (
            <Animated.View entering={FadeInDown.duration(200)} style={styles.error} accessibilityLiveRegion="polite">
              <Icon name="error" size={18} color={C.absent} />
              <Text style={[T.sub, { color: C.absent, flex: 1 }]}>{error}</Text>
            </Animated.View>
          ) : null}
        </>
      )}
    </Screen>
  );
}

/* ------------------------------------------------------------------ parts */

function Mark({ m, size = 40 }: { m: PayMethod; size?: number }) {
  const b = BRAND[m.provider];
  return (
    <View style={[styles.mark, { width: size, height: size, borderRadius: size * 0.3, backgroundColor: b.soft }]}>
      {m.provider === 'card' ? (
        <Icon name="wallet" size={size * 0.5} color={b.color} />
      ) : (
        <Text style={{ color: b.color, fontWeight: '800', fontSize: b.mark.length > 1 ? 13 : 17, letterSpacing: -0.3 }}>{b.mark}</Text>
      )}
    </View>
  );
}

function MethodRow({ m, on, last, onPress }: { m: PayMethod; on: boolean; last: boolean; onPress: () => void }) {
  const accent = useAccent();
  const sub =
    m.kind === 'redirect'
      ? 'Karta yoki ilova orqali, darhol'
      : m.kind === 'account'
        ? t('Ilovada, hisob raqami bilan')
        : 'Kartaga o‘tkazma va skrinshot';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected: on }}
      accessibilityLabel={m.title}
      style={({ pressed }) => [styles.methodRow, !last && styles.line, pressed && { opacity: 0.6 }]}>
      <Mark m={m} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm }}>
          <Text style={T.head} numberOfLines={1}>{m.title}</Text>
          {m.test_mode ? <Pill label="Sinov" tone="warn" /> : null}
        </View>
        <Text style={T.small} numberOfLines={1}>{sub}</Text>
      </View>
      <View style={[styles.radio, on && { borderColor: accent.tint }]}>{on ? <View style={[styles.radioDot, { backgroundColor: accent.tint }]} /> : null}</View>
    </Pressable>
  );
}

function RedirectNote({ m, waiting, onCheck }: { m: PayMethod; waiting: number | null; onCheck: () => void }) {
  return (
    <Glass style={styles.note}>
      <Icon name={waiting ? 'pending' : 'lock'} size={20} color={C.ink2} />
      <View style={{ flex: 1, gap: 6 }}>
        <Text style={T.sub}>
          {waiting
            ? t('{m} sahifasida to‘lovni yakunlang. To‘lov tushishi bilan shu yerda ko‘rinadi.', { m: m.title })
            : t('{m} xavfsiz sahifasi ochiladi. Karta ma’lumotlari ilovaga kiritilmaydi.', { m: m.title })}
        </Text>
        {waiting ? (
          <Pressable onPress={onCheck} accessibilityRole="button" hitSlop={8}>
            <Text style={[T.sub, { fontWeight: '700', color: C.ink }]}>Yana tekshirish</Text>
          </Pressable>
        ) : null}
      </View>
    </Glass>
  );
}

function CopyLine({ label, value, display, big }: { label: string; value: string; display?: string; big?: boolean }) {
  const accent = useAccent();
  const [copied, setCopied] = useState(false);
  const copy = () => {
    haptic.light();
    Clipboard.setStringAsync(value).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <View style={styles.copyLine}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={T.small}>{label}</Text>
        <Text style={[T.num, { fontSize: big ? 22 : 18, letterSpacing: big ? 0.5 : -0.2 }]} selectable numberOfLines={1} adjustsFontSizeToFit>
          {display ?? value}
        </Text>
      </View>
      <Pressable
        onPress={copy}
        accessibilityRole="button"
        accessibilityLabel={`${label}: nusxalash`}
        style={({ pressed }) => [styles.copyBtn, { backgroundColor: copied ? C.presentSoft : accent.soft }, pressed && { opacity: 0.7 }]}>
        <Icon name={copied ? 'check' : 'copy'} size={16} color={copied ? C.present : accent.deep} />
        <Text style={[styles.copyText, { color: copied ? C.present : accent.deep }]}>{copied ? 'Nusxalandi' : t('Nusxa')}</Text>
      </Pressable>
    </View>
  );
}

function AccountSteps({ m, total }: { m: PayMethod; total: number }) {
  const app = APP_NAME[m.provider];
  const steps = [
    t('{n} ilovasini oching va «To‘lovlar» bo‘limiga kiring.', { n: app }),
    'Qidiruvga o‘quv markazingiz nomini yozing.',
    'Hisob raqami maydoniga yuqoridagi raqamni kiriting.',
    'Summani kiriting va to‘lang. Pul shu zahoti hisobingizga tushadi.',
  ];
  return (
    <Glass style={{ padding: S.lg, gap: S.md }}>
      <CopyLine label={t('Hisob raqami (o‘quvchi ID)')} value={m.account || ''} big />
      {total > 0 ? <CopyLine label={t('To‘lanadigan summa, so‘m')} value={String(total)} display={money(total)} /> : null}
      <View style={{ gap: S.sm, marginTop: S.xs }}>
        {steps.map((s, i) => (
          <View key={s} style={{ flexDirection: 'row', gap: S.md }}>
            <Text style={[styles.stepNo]}>{i + 1}</Text>
            <Text style={[T.sub, { flex: 1 }]}>{s}</Text>
          </View>
        ))}
      </View>
    </Glass>
  );
}

function CardTransfer({
  m,
  amount,
  placeholder,
  onAmount,
  shot,
  onPick,
  note,
  onNote,
}: {
  m: PayMethod;
  amount: string;
  placeholder: string;
  onAmount: (v: string) => void;
  shot: ImagePicker.ImagePickerAsset | null;
  onPick: () => void;
  note: string;
  onNote: (v: string) => void;
}) {
  const accent = useAccent();
  return (
    <View style={{ gap: S.lg }}>
      <View style={[styles.card, { backgroundColor: C.ink }]}>
        <View style={styles.cardShine} />
        <Text style={styles.cardBank}>{m.bank || m.title}</Text>
        <CardNumber value={m.card_number || ''} />
        <Text style={styles.cardHolder} numberOfLines={1}>{m.card_holder}</Text>
      </View>
      {m.instructions ? (
        <Glass style={styles.note}>
          <Icon name="message" size={18} color={C.ink2} />
          <Text style={[T.sub, { flex: 1 }]}>{m.instructions}</Text>
        </Glass>
      ) : null}

      <Glass style={{ padding: S.lg, gap: S.lg }}>
        <View style={{ gap: 6 }}>
          <Text style={T.small}>{t('O‘tkazgan summangiz, so‘m')}</Text>
          <TextInput
            value={amount}
            onChangeText={(v) => onAmount(money(v.replace(/\D/g, '').slice(0, 9)).replace(/^0$/, ''))}
            placeholder={placeholder}
            placeholderTextColor={C.ink3}
            keyboardType="number-pad"
            inputMode="numeric"
            style={[styles.input, T.num, { fontSize: 22 }]}
            accessibilityLabel={t('O‘tkazgan summa')}
          />
        </View>

        <Pressable onPress={onPick} accessibilityRole="button" accessibilityLabel={t('To‘lov skrinshotini tanlash')} style={({ pressed }) => [styles.shot, { borderColor: shot ? 'transparent' : accent.tint }, pressed && { opacity: 0.7 }]}>
          {shot ? (
            <>
              <Image source={{ uri: shot.uri }} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top" />
              <View style={styles.shotChange}>
                <Icon name="refresh" size={14} color="#fff" />
                <Text style={styles.shotChangeText}>Almashtirish</Text>
              </View>
            </>
          ) : (
            <>
              <Icon name="photo" size={26} color={accent.deep} />
              <Text style={[T.head, { color: accent.deep }]}>{t('To‘lov skrinshotini yuklang')}</Text>
              <Text style={[T.small, { textAlign: 'center' }]}>{t('Bank ilovasidagi chek: summa, sana va qabul qiluvchi ko‘rinsin')}</Text>
            </>
          )}
        </Pressable>

        {/* Wrapped: on web a bare input would sit under the glass's blur layer. */}
        <View>
          <TextInput
            value={note}
            onChangeText={onNote}
            placeholder="Izoh (ixtiyoriy)"
            placeholderTextColor={C.ink3}
            style={[styles.input, T.body]}
            maxLength={300}
            accessibilityLabel={t('Izoh')}
          />
        </View>
      </Glass>
    </View>
  );
}

function CardNumber({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Pressable
      onPress={() => {
        haptic.light();
        Clipboard.setStringAsync(value).catch(() => {});
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      accessibilityRole="button"
      accessibilityLabel="Karta raqamini nusxalash"
      style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: S.md }, pressed && { opacity: 0.7 }]}>
      <Text style={styles.cardNumber} numberOfLines={1} adjustsFontSizeToFit>{cardGroups(value)}</Text>
      <View style={styles.cardCopy}>
        <Icon name={copied ? 'check' : 'copy'} size={16} color="#fff" />
      </View>
    </Pressable>
  );
}

function DoneView({ done, name }: { done: NonNullable<Done>; name?: string }) {
  const paid = done.kind === 'paid';
  return (
    <Screen back title={t('To‘lov')} subtitle={name || undefined}>
      <Animated.View entering={FadeInDown.duration(280)}>
        <Glass strong style={styles.done}>
          <View style={[styles.doneIcon, { backgroundColor: paid ? C.presentSoft : C.warnSoft }]}>
            <Icon name={paid ? 'checkCircle' : 'pending'} size={34} color={paid ? C.present : C.warn} />
          </View>
          <Text style={[T.title, { textAlign: 'center' }]}>{paid ? t('To‘lov qabul qilindi') : 'Skrinshot yuborildi'}</Text>
          <Text style={[T.num, { fontSize: 30 }]}>
            {money(done.amount)} <Text style={{ fontSize: 16 }}>{t('so‘m')}</Text>
          </Text>
          <Text style={[T.sub, { textAlign: 'center' }]}>
            {paid ? 'Pul hisobingizga tushdi, qarzdorlik yangilandi.' : t('Administrator tekshirgach, to‘lov hisobingizga tushadi. Holatini «To‘lovlar» sahifasida ko‘rasiz.')}
          </Text>
          <Button label={t('To‘lovlarga qaytish')} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} style={{ alignSelf: 'stretch', marginTop: S.sm }} />
        </Glass>
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  cardTitle: { paddingTop: S.lg, paddingBottom: S.xs, letterSpacing: 0.6, fontWeight: '700' },
  line: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  debtRow: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: S.md, minHeight: 60 },
  check: { width: 24, height: 24, borderRadius: 8, borderWidth: 2, borderColor: 'rgba(14,21,48,0.2)', alignItems: 'center', justifyContent: 'center' },
  totalRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingVertical: S.md, borderTopWidth: 1, borderTopColor: C.line },
  methodRow: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: S.md, minHeight: 64 },
  mark: { alignItems: 'center', justifyContent: 'center' },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: 'rgba(14,21,48,0.2)', alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 10, height: 10, borderRadius: 5 },
  note: { flexDirection: 'row', gap: S.md, padding: S.lg, alignItems: 'flex-start' },
  copyLine: { flexDirection: 'row', alignItems: 'center', gap: S.md },
  copyBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: S.md, borderRadius: R.pill },
  copyText: { fontSize: 14, fontWeight: '700' },
  stepNo: { width: 22, height: 22, borderRadius: 11, backgroundColor: C.noneSoft, textAlign: 'center', lineHeight: 22, fontSize: 12, fontWeight: '800', color: C.ink2, overflow: 'hidden' },
  card: { borderRadius: R.lg, padding: S.xl, gap: S.lg, overflow: 'hidden', minHeight: 180, justifyContent: 'space-between' },
  cardShine: { position: 'absolute', width: 260, height: 260, borderRadius: 130, right: -90, top: -120, backgroundColor: 'rgba(255,255,255,0.08)' },
  cardBank: { color: 'rgba(255,255,255,0.75)', fontSize: 14, fontWeight: '700', letterSpacing: 0.3 },
  cardNumber: { flex: 1, color: '#fff', fontSize: 20, fontWeight: '700', letterSpacing: 1, fontVariant: ['tabular-nums'] },
  cardCopy: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  cardHolder: { color: 'rgba(255,255,255,0.88)', fontSize: 15, fontWeight: '600', letterSpacing: 0.6, textTransform: 'uppercase' },
  input: { minHeight: 48, borderRadius: R.sm, paddingHorizontal: S.md, backgroundColor: 'rgba(255,255,255,0.7)', borderWidth: 1, borderColor: C.line, color: C.ink },
  shot: { height: 168, borderRadius: R.md, borderWidth: 1.5, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', gap: 6, padding: S.lg, overflow: 'hidden' },
  shotChange: { position: 'absolute', right: S.sm, bottom: S.sm, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, height: 28, borderRadius: 14, backgroundColor: 'rgba(0,0,0,0.55)' },
  shotChangeText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  error: { flexDirection: 'row', alignItems: 'center', gap: S.sm, padding: S.md, borderRadius: R.md, backgroundColor: C.absentSoft },
  done: { padding: S.xl, alignItems: 'center', gap: S.md },
  doneIcon: { width: 68, height: 68, borderRadius: 34, alignItems: 'center', justifyContent: 'center' },
});
