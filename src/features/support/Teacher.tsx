import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { fileUrl } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { relativeDay } from '@/lib/format';
import { Glass } from '@/ui/Glass';
import { Avatar, Empty, ErrorBox, haptic, Loading, Pill, Screen, Section, Tap } from '@/ui/kit';
import { C, R, S, T } from '@/ui/theme';
import { BottomSheet, Danger, Days, errText, isOpen, Problem, STATUS, two, useLive, type Booking, type TeacherView } from './shared';

const REASONS = ['Bu vaqtda bandman', 'Boshqa vaqtni tanlang', 'Guruh ustozingizga murojaat qiling'];
type Do = (b: Booking, path: 'accept' | 'refuse' | 'mark', body?: unknown) => Promise<boolean>;

/** The support teacher's own section: requests to answer, the coming slots, and who came. */
export function TeacherSupport() {
  const q = useLive<TeacherView>('/support-booking/teacher', true, 15_000);
  const d = q.data;
  const [day, setDay] = useState<string | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [refuse, setRefuse] = useState<Booking | null>(null);
  const run: Do = async (b, path, body) => {
    if (busy != null) return false;
    setBusy(b.id);
    setErr(null);
    try {
      await q.act(`/support-booking/teacher/${b.id}/${path}`, 'POST', body ?? {});
      haptic.success();
      return true;
    } catch (e) {
      haptic.warn();
      setErr(errText(e));
      q.look();
      return false;
    } finally {
      setBusy(null);
    }
  };
  const waiting = d ? [...d.days.flatMap((x) => x.slots.flatMap((s) => s.bookings)), ...d.later].filter((b) => b.status === 'pending') : [];
  const at = d?.days.find((x) => x.day === day) ?? d?.days[0];
  // Came or not: asked for those whose time is over and nobody has answered yet.
  const unmarked = d?.past.filter((b) => b.status === 'accepted') ?? [];
  const old = d?.past.filter((b) => b.status !== 'accepted') ?? [];
  // Nothing above the sections: the first title is on the crown.
  const bare = !!d?.enabled && !err;

  return (
    <Screen back title="Support bron" refreshing={q.refreshing} onRefresh={q.refresh}>
      {q.loading ? (
        <Loading />
      ) : !d ? (
        <ErrorBox message={q.error ?? ''} onRetry={q.reload} />
      ) : !d.rules.length && !d.days.length && !d.past.length && !d.later.length ? (
        <Empty icon="booking" title="Qabul vaqtingiz kiritilmagan" text="Administrator kun va soatlaringizni kiritsa, o‘quvchilar shu vaqtlarga bron qiladi." />
      ) : (
        <>
          {!d.enabled ? <Text style={styles.off}>Bron qilish hozir markaz tomonidan yopilgan. Avvalgi bronlar o‘z kuchida.</Text> : null}
          {err ? <Problem text={err} /> : null}
          {waiting.length ? (
            <Section onCrown={bare} title={`Javob kutmoqda: ${waiting.length}`}>
              <View style={{ gap: S.md }}>
                {waiting.map((b) => (
                  <Glass key={b.id} strong style={{ padding: S.lg, gap: S.md }}>
                    <Who b={b} when />
                    <View style={{ flexDirection: 'row', gap: S.sm }}>
                      <Choice label="Rad etish" fg={C.absent} bg={C.absentSoft} disabled={busy != null} onPress={() => setRefuse(b)} />
                      <Choice label="Qabul qilish" fg="#fff" bg={C.present} disabled={busy != null} onPress={() => run(b, 'accept')} />
                    </View>
                  </Glass>
                ))}
              </View>
            </Section>
          ) : null}
          {unmarked.length ? (
            <Section onCrown={bare && !waiting.length} title="Keldimi?">
              <Glass strong style={{ paddingHorizontal: S.lg }}>
                {unmarked.map((b, i) => (
                  <View key={b.id} style={[{ paddingVertical: S.md, gap: S.sm }, i > 0 && styles.line]}>
                    <Who b={b} when />
                    <Came b={b} busy={busy != null} run={run} />
                  </View>
                ))}
              </Glass>
            </Section>
          ) : null}
          {at ? (
            <Section onCrown={bare && !waiting.length && !unmarked.length} title="Jadvalingiz">
              <Glass strong style={{ padding: S.lg, paddingBottom: S.xs, gap: S.sm }}>
                <Days
                  days={d.days.map((x) => ({ day: x.day, count: x.slots.flatMap((s) => s.bookings).filter((b) => b.status === 'pending').length, dim: !x.slots.some((s) => s.bookings.length) }))}
                  value={at.day}
                  onChange={setDay}
                />
                <View>
                  {at.slots.map((s, i) => (
                    <View key={`${s.start}${s.end}`} style={[styles.slot, i > 0 && styles.line]}>
                      <View style={{ width: 76 }}>
                        <Text style={{ fontSize: 17, lineHeight: 22, fontWeight: '700', fontVariant: ['tabular-nums'], color: s.bookings.length ? C.ink : C.ink3 }}>{s.start}</Text>
                        <Text style={styles.till}>{s.end} gacha</Text>
                        {s.capacity ? <Text style={styles.till}>{s.bookings.length} / {s.capacity} o‘rin</Text> : null}
                      </View>
                      {s.bookings.length ? (
                        <View style={{ flex: 1, minWidth: 0, gap: S.md }}>
                          {s.bookings.map((b) => (
                            <View key={b.id} style={{ gap: S.xs }}>
                              <Who b={b} />
                              {b.status !== 'accepted' ? null : +new Date(b.starts_at) <= Date.now() ? (
                                <Came b={b} busy={busy != null} run={run} />
                              ) : (
                                <Pressable disabled={busy != null} onPress={() => setRefuse(b)} hitSlop={6} accessibilityRole="button" style={({ pressed }) => [styles.undo, pressed && { opacity: 0.6 }]}>
                                  <Text style={{ fontSize: 13, fontWeight: '700', color: C.absent }}>Bronni bekor qilish</Text>
                                </Pressable>
                              )}
                            </View>
                          ))}
                        </View>
                      ) : (
                        <Text style={[T.small, { flex: 1, fontSize: 14, alignSelf: 'center' }]}>Bo‘sh</Text>
                      )}
                    </View>
                  ))}
                </View>
              </Glass>
            </Section>
          ) : null}
          {old.length ? (
            <Section onCrown={bare && !waiting.length && !unmarked.length && !at} title="Avvalgilari">
              <Glass style={{ paddingHorizontal: S.lg }}>
                {old.slice(0, 30).map((b, i) => (
                  <View key={b.id} style={[{ paddingVertical: S.md }, i > 0 && styles.line]}>
                    <Who b={b} when />
                  </View>
                ))}
              </Glass>
            </Section>
          ) : null}
          {refuse ? (
            <RefuseSheet
              b={refuse}
              busy={busy != null}
              onClose={() => busy == null && setRefuse(null)}
              onSend={async (reason) => {
                await run(refuse, 'refuse', { reason });
                setRefuse(null);
              }}
            />
          ) : null}
        </>
      )}
    </Screen>
  );
}

function Who({ b, when }: { b: Booking; when?: boolean }) {
  const pill = <Pill label={b.status === 'missed' ? 'Kelmadi' : b.status === 'done' ? 'Keldi' : STATUS[b.status].label} tone={STATUS[b.status].tone} />;
  return (
    <View style={{ flexDirection: 'row', gap: S.md }}>
      <Avatar uri={fileUrl(b.student.photo, 'students')} person={two(b.student.name)} size={40} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[T.head, { fontSize: 16 }]} numberOfLines={1}>{b.student.name}</Text>
        <Text style={[T.small, { fontVariant: ['tabular-nums'] }]} numberOfLines={when ? 2 : 1}>{when ? `${relativeDay(b.day)}, ${b.start}` : b.student.groups || 'Guruhsiz'}</Text>
        {/* In the timetable the row is narrow: the state goes under the name. */}
        {!when ? <View style={{ marginTop: S.xs }}>{pill}</View> : null}
        {b.topic ? <Text style={[T.sub, { fontSize: 14, marginTop: S.xs }]} numberOfLines={3}>{b.topic}</Text> : null}
        {b.reason && !isOpen(b) ? <Text style={T.small} numberOfLines={2}>Sababi: {b.reason}</Text> : null}
      </View>
      {when && b.status !== 'pending' ? pill : null}
    </View>
  );
}

function Choice({ label, fg, bg, disabled, onPress }: { label: string; fg: string; bg: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      disabled={disabled}
      onPress={() => {
        haptic.light();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      style={({ pressed }) => [styles.choice, { backgroundColor: bg, opacity: disabled ? 0.5 : pressed ? 0.75 : 1 }]}>
      <Text style={{ fontSize: 15, fontWeight: '700', color: fg }} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

function Came({ b, busy, run }: { b: Booking; busy: boolean; run: Do }) {
  return (
    <View style={{ flexDirection: 'row', gap: S.sm }}>
      <Choice label="Kelmadi" fg={C.absent} bg={C.absentSoft} disabled={busy} onPress={() => run(b, 'mark', { came: false })} />
      <Choice label="Keldi" fg={C.present} bg={C.presentSoft} disabled={busy} onPress={() => run(b, 'mark', { came: true })} />
    </View>
  );
}

function RefuseSheet({ b, busy, onClose, onSend }: { b: Booking; busy: boolean; onClose: () => void; onSend: (reason: string) => void }) {
  const { accent } = useMe();
  const [reason, setReason] = useState('');
  const undo = b.status === 'accepted';
  return (
    <BottomSheet title={undo ? 'Bronni bekor qilish' : 'So‘rovni rad etish'} onClose={onClose}>
      <Text style={T.sub}>{b.student.name}, {relativeDay(b.day)}, {b.start}. Sababi o‘quvchiga ko‘rinadi.</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: S.sm }}>
        {REASONS.map((x) => {
          const on = reason === x;
          return (
            <Tap key={x} onPress={() => setReason(x)} accessibilityRole="button" accessibilityState={{ selected: on }} style={[styles.reason, { backgroundColor: on ? accent.soft : C.bg }]}>
              <Text style={{ fontSize: 14, fontWeight: '600', color: on ? accent.deep : C.ink2 }}>{x}</Text>
            </Tap>
          );
        })}
      </View>
      <TextInput multiline maxLength={300} value={reason} editable={!busy} onChangeText={setReason} placeholder="Sababi (ixtiyoriy)" placeholderTextColor={C.ink3} accessibilityLabel="Sababi" style={styles.input} />
      <Danger label={undo ? 'Bronni bekor qilish' : 'Rad etish'} loading={busy} onPress={() => onSend(reason.trim())} />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  line: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line },
  off: { fontSize: 14, lineHeight: 20, fontWeight: '500', color: C.ink, backgroundColor: C.warnSoft, borderRadius: R.md, overflow: 'hidden', paddingHorizontal: S.lg, paddingVertical: S.md },
  slot: { flexDirection: 'row', gap: S.md, paddingVertical: S.md },
  till: { fontSize: 12, lineHeight: 16, fontWeight: '500', color: C.ink3, fontVariant: ['tabular-nums'] },
  undo: { alignSelf: 'flex-start', minHeight: 32, justifyContent: 'center', marginLeft: 52 },
  choice: { flex: 1, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', paddingHorizontal: S.sm },
  reason: { minHeight: 40, borderRadius: 20, paddingHorizontal: S.lg, justifyContent: 'center' },
  input: { minHeight: 70, maxHeight: 140, borderRadius: R.md, backgroundColor: C.bg, paddingHorizontal: S.lg, paddingTop: S.md, paddingBottom: S.md, fontSize: 16, lineHeight: 22, color: C.ink, textAlignVertical: 'top' },
});
