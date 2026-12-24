import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { fileUrl } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { relativeDay } from '@/lib/format';
import { t } from '@/lib/i18n';
import { Glass } from '@/ui/Glass';
import { Avatar, Button, Empty, ErrorBox, haptic, Loading, Pill, Screen, Section, Tap } from '@/ui/kit';
import { C, R, S, T } from '@/ui/theme';
import { BottomSheet, byStart, Danger, Days, errText, isOpen, Problem, STATUS, two, useLive, type Booking, type Mine, type Person, type Slot } from './shared';

export function StudentSupport() {
  const q = useLive<Mine>('/support-booking/me');
  const d = q.data;
  const [who, setWho] = useState<number | null>(null);
  const [day, setDay] = useState<string | null>(null);
  const [pick, setPick] = useState<{ s: Slot; day: string; teacher: Person } | null>(null);
  const [drop, setDrop] = useState<Booking | null>(null);
  const teacher = d?.enabled ? (d.teachers.find((x) => x.id === who) ?? d.teachers[0]) : undefined;
  const at =
    teacher?.days.find((x) => x.day === day) ??
    teacher?.days.find((x) => x.slots.some((s) => s.state === 'free')) ??
    teacher?.days.find((x) => x.slots.length) ??
    teacher?.days[0];
  const active = d?.enabled ? d.bookings.filter(isOpen).sort(byStart) : [];
  const old = d?.enabled ? d.bookings.filter((b) => !isOpen(b)) : [];
  const limit = !!d?.enabled && d.active >= d.max_active;

  return (
    <Screen back title={t('Support bron')} refreshing={q.refreshing} onRefresh={q.refresh}>
      {q.loading ? (
        <Loading />
      ) : !d ? (
        <ErrorBox message={q.error ?? ''} onRetry={q.reload} />
      ) : !d.enabled || (!d.teachers.length && !d.bookings.length) ? (
        <Empty icon="booking" title={t('Bron qilish hozir yopiq')} text={t('Markazingiz support ustozlar vaqtini ochsa, shu yerda tanlaysiz.')} />
      ) : (
        <>
          {active.length ? (
            <Section onCrown title={t('Bronlaringiz')}>
              <View style={{ gap: S.md }}>{active.map((b) => <MineCard key={b.id} b={b} onCancel={() => setDrop(b)} />)}</View>
            </Section>
          ) : null}
          {teacher && at ? (
            <Section onCrown={!active.length} title={t('Bo‘sh vaqtlar')}>
              <Glass strong style={{ padding: S.lg, gap: S.lg }}>
                {d.teachers.length > 1 ? (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -S.lg }} contentContainerStyle={{ paddingHorizontal: S.lg, gap: S.sm }}>
                    {d.teachers.map((x) => (
                      <TeacherChip
                        key={x.id}
                        x={x}
                        on={x.id === teacher.id}
                        onPress={() => {
                          setWho(x.id);
                          setDay(null);
                        }}
                      />
                    ))}
                  </ScrollView>
                ) : (
                  <View style={styles.who}>
                    <Avatar key={teacher.id} uri={fileUrl(teacher.photo, 'teachers')} person={two(teacher.name)} size={46} />
                    <Text style={[T.head, { flex: 1, fontSize: 18 }]} numberOfLines={2}>{teacher.name}</Text>
                  </View>
                )}
                <Days days={teacher.days.map((x) => ({ day: x.day, dim: !x.slots.some((s) => s.state === 'free') }))} value={at.day} onChange={setDay} />
                {limit ? (
                  <Text style={styles.limit}>{t('Sizda {n} ta faol bron bor. Bittasi tugasa yoki bekor qilsangiz, yana bron qila olasiz.', { n: d.active })}</Text>
                ) : null}
                {at.slots.length ? (
                  <View style={styles.grid}>
                    {at.slots.map((s) => <SlotButton key={s.at} s={s} off={limit} onPress={() => setPick({ s, day: at.day, teacher })} />)}
                  </View>
                ) : (
                  <Text style={[T.sub, { paddingVertical: S.sm }]}>{t('Bu kuni qabul yo‘q. Boshqa kunni tanlang.')}</Text>
                )}
              </Glass>
            </Section>
          ) : null}
          {old.length ? (
            <Section onCrown={!active.length && !teacher} title={t('Avvalgi bronlar')}>
              <Glass style={{ paddingHorizontal: S.lg }}>
                {old.slice(0, 20).map((b, i) => (
                  <View key={b.id} style={[styles.old, i > 0 && styles.line]}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={[T.head, { fontSize: 16, fontVariant: ['tabular-nums'] }]}>{relativeDay(b.day)}, {b.start}</Text>
                      <Text style={T.small} numberOfLines={4}>{b.teacher.name}{b.reason ? `. ${t('Sababi')}: ${b.reason}` : ''}</Text>
                    </View>
                    <Pill label={t(STATUS[b.status].label)} tone={STATUS[b.status].tone} />
                  </View>
                ))}
              </Glass>
            </Section>
          ) : null}
          {pick ? <BookSheet {...pick} onClose={() => setPick(null)} act={q.act} onStale={q.look} /> : null}
          {drop ? <DropSheet b={drop} onClose={() => setDrop(null)} act={q.act} onStale={q.look} /> : null}
        </>
      )}
    </Screen>
  );
}

type Act = (path: string, method: 'POST' | 'DELETE', body?: unknown) => Promise<void>;

function MineCard({ b, onCancel }: { b: Booking; onCancel: () => void }) {
  return (
    <Glass strong style={{ padding: S.lg, gap: S.md }}>
      <View style={{ flexDirection: 'row', gap: S.md }}>
        <View style={{ flex: 1 }}>
          <Text style={[T.title, { fontSize: 20, lineHeight: 25, fontVariant: ['tabular-nums'] }]}>{b.start} – {b.end}</Text>
          <Text style={T.sub}>{relativeDay(b.day)}</Text>
        </View>
        <Pill label={t(STATUS[b.status].label)} tone={STATUS[b.status].tone} style={{ maxWidth: '55%' }} />
      </View>
      <View style={styles.who}>
        <Avatar uri={fileUrl(b.teacher.photo, 'teachers')} person={two(b.teacher.name)} size={38} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[T.head, { fontSize: 15 }]} numberOfLines={1}>{b.teacher.name}</Text>
          {b.topic ? <Text style={T.small} numberOfLines={1}>{b.topic}</Text> : null}
        </View>
        <Tap onPress={onCancel} accessibilityRole="button" accessibilityLabel={t('Bekor qilish')} style={styles.cancel}>
          <Text style={{ fontSize: 14, fontWeight: '700', color: C.absent }}>{t('Bekor qilish')}</Text>
        </Tap>
      </View>
    </Glass>
  );
}

function TeacherChip({ x, on, onPress }: { x: Mine['teachers'][number]; on: boolean; onPress: () => void }) {
  const { accent } = useMe();
  return (
    <Tap
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      accessibilityLabel={x.name}
      style={[styles.chip, { backgroundColor: on ? accent.soft : 'rgba(14,21,48,0.035)', borderColor: on ? accent.tint : 'transparent' }]}>
      <Avatar uri={fileUrl(x.photo, 'teachers')} person={two(x.name)} size={40} />
      <View style={{ flexShrink: 1 }}>
        <Text style={{ fontSize: 15, lineHeight: 20, fontWeight: '700', color: on ? accent.deep : C.ink }} numberOfLines={1}>{x.name}</Text>
        {x.mine ? <Text style={{ fontSize: 12, lineHeight: 16, fontWeight: '500', color: on ? accent.deep : C.ink3 }} numberOfLines={1}>{t('Ustozingiz')}</Text> : null}
      </View>
    </Tap>
  );
}

function SlotButton({ s, off, onPress }: { s: Slot; off: boolean; onPress: () => void }) {
  const { accent } = useMe();
  const free = s.state === 'free';
  const own = s.state === 'pending' || s.state === 'accepted';
  const under = own
    ? t(s.state === 'pending' ? 'Kutilmoqda' : 'Sizniki')
    : s.state === 'full'
      ? t('Band')
      : s.state === 'refused'
        ? t('Rad etilgan')
        : s.state === 'clash'
          ? t('Bronga to‘g‘ri keladi')
          : s.capacity > 1
            ? t('{n} o‘rin', { n: s.left })
            : t('Bo‘sh');
  return (
    <View style={styles.cell}>
      <Tap
        disabled={!free || off}
        onPress={() => {
          haptic.tap();
          onPress();
        }}
        accessibilityRole="button"
        accessibilityState={{ disabled: !free || off }}
        accessibilityLabel={`${s.start}–${s.end}, ${under}`}
        style={[styles.slot, { backgroundColor: own ? (s.state === 'accepted' ? C.presentSoft : C.warnSoft) : free ? accent.soft : 'rgba(14,21,48,0.045)', opacity: free && off ? 0.55 : 1 }]}>
        <Text style={{ fontSize: 17, lineHeight: 22, fontWeight: '700', fontVariant: ['tabular-nums'], color: own ? C.ink : free ? accent.deep : C.ink3, textDecorationLine: s.state === 'full' ? 'line-through' : 'none' }}>{s.start}</Text>
        <Text style={{ fontSize: 12, lineHeight: 16, fontWeight: '500', color: own || free ? C.ink2 : C.ink3 }} numberOfLines={1}>{under}</Text>
      </Tap>
    </View>
  );
}

function BookSheet({ teacher, day, s, onClose, act, onStale }: { teacher: Person; day: string; s: Slot; onClose: () => void; act: Act; onStale: () => void }) {
  const [topic, setTopic] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const send = async () => {
    if (busy) return;
    setBusy(true);
    setErr(null);
    try {
      await act('/support-booking/me', 'POST', { teacher_id: teacher.id, at: s.at, topic: topic.trim() });
      haptic.success();
      onClose();
    } catch (e) {
      haptic.warn();
      setErr(errText(e));
      setBusy(false);
      onStale();
    }
  };
  return (
    <BottomSheet title={`${relativeDay(day)}, ${s.start} – ${s.end}`} onClose={() => !busy && onClose()}>
      <View style={styles.who}>
        <Avatar uri={fileUrl(teacher.photo, 'teachers')} person={two(teacher.name)} size={44} />
        <Text style={[T.head, { flex: 1 }]} numberOfLines={2}>{teacher.name}</Text>
      </View>
      <Text style={[T.small, { fontWeight: '600', color: C.ink2 }]}>{t('Nima bo‘yicha yordam kerak? (ixtiyoriy)')}</Text>
      <TextInput multiline maxLength={300} value={topic} editable={!busy} onChangeText={setTopic} placeholder={t('Masalan: Writing task 2, tekshirib bering')} placeholderTextColor={C.ink3} accessibilityLabel={t('Nima bo‘yicha yordam kerak? (ixtiyoriy)')} style={styles.input} />
      {err ? <Problem text={err} /> : null}
      <Button label={t('Bron qilish')} loading={busy} onPress={send} />
      <Text style={[T.small, { textAlign: 'center' }]}>{t('Ustoz qabul qilgach, sizga xabar keladi.')}</Text>
    </BottomSheet>
  );
}

function DropSheet({ b, onClose, act, onStale }: { b: Booking; onClose: () => void; act: Act; onStale: () => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const go = async () => {
    if (busy) return;
    setBusy(true);
    setErr(null);
    try {
      await act(`/support-booking/me/${b.id}`, 'DELETE');
      haptic.success();
      onClose();
    } catch (e) {
      haptic.warn();
      setErr(errText(e));
      setBusy(false);
      onStale();
    }
  };
  return (
    <BottomSheet title={t('Bron bekor qilinsinmi?')} onClose={() => !busy && onClose()}>
      <Text style={T.body}>{b.teacher.name}. {relativeDay(b.day)}, {b.start}. {t('Vaqt boshqa o‘quvchilarga ochiladi.')}</Text>
      {err ? <Problem text={err} /> : null}
      <Danger label={t('Ha, bekor qilish')} loading={busy} onPress={go} />
      <Button label={t('Yo‘q, qolsin')} kind="quiet" disabled={busy} onPress={onClose} />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  who: { flexDirection: 'row', alignItems: 'center', gap: S.md },
  line: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line },
  old: { flexDirection: 'row', gap: S.md, paddingVertical: S.md },
  limit: { fontSize: 14, lineHeight: 20, fontWeight: '500', color: C.ink, backgroundColor: C.warnSoft, borderRadius: 16, overflow: 'hidden', paddingHorizontal: S.lg, paddingVertical: S.md },
  cancel: { height: 44, paddingLeft: S.sm, justifyContent: 'center' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 60, maxWidth: 240, borderRadius: 20, borderWidth: 2, paddingLeft: S.sm, paddingRight: S.md },
  // Three to a row whatever the phone's width, with the gap inside each cell.
  grid: { flexDirection: 'row', flexWrap: 'wrap', margin: -4 },
  cell: { width: '33.333%', padding: 4 },
  slot: { height: 62, borderRadius: 18, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  input: { minHeight: 88, maxHeight: 150, borderRadius: R.md, backgroundColor: C.bg, paddingHorizontal: S.lg, paddingTop: S.md, paddingBottom: S.md, fontSize: 16, lineHeight: 22, color: C.ink, textAlignVertical: 'top' },
});
