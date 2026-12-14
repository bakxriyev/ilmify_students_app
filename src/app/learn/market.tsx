import { useState } from 'react';
import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useAuth } from '@/lib/auth';
import { coinsApi, ddmm, mediaUrl, type Product } from '@/lib/lms';
import { useLoad } from '@/lib/use-load';
import { ChildPicker } from '@/features/parent/ChildPicker';
import { Card, Chips, notify, Sheet, useInTab, useLearner } from '@/features/learn/shared';
import { Icon } from '@/ui/Icon';
import { Avatar, Button, Empty, ErrorBox, Loading, Pill, Row, Screen, Segmented, Tap } from '@/ui/kit';
import { C, R, S, T } from '@/ui/theme';
import { t } from '@/lib/i18n';

type Tab = 'shop' | 'orders' | 'top' | 'history';
const coin = (n: number) => Math.floor(n).toLocaleString('ru-RU');

export default function Market() {
  const learner = useLearner();
  const inTab = useInTab();
  const [tab, setTab] = useState<Tab>('shop');
  const me = useLoad(() => coinsApi.me(learner.studentId), [learner.studentId, learner.ready]);
  const bal = me.data?.balance ?? 0;
  return (
    <Screen
      back={!inTab}
      title={t('Coin')}
      subtitle={learner.isParent ? learner.childName : t('Coinlaringizni sovg‘aga almashtiring')}
      right={
        <View style={styles.balance} accessibilityLabel={t('Balans {n} coin', { n: coin(bal) })}>
          <Icon name="coin" size={18} color="#B26B00" />
          <Text style={[T.num, { fontSize: 18, color: '#6A3F00' }]}>{me.loading ? '…' : coin(bal)}</Text>
        </View>
      }
      refreshing={me.refreshing}
      onRefresh={me.refresh}>
      <ChildPicker />
      <Segmented value={tab} onChange={setTab} items={[{ key: 'shop', label: t('Do‘kon') }, { key: 'orders', label: t('Buyurtma') }, { key: 'top', label: t('Reyting') }, { key: 'history', label: t('Tarix') }]} />
      {tab === 'shop' ? <Shop studentId={learner.studentId} balance={bal} onBought={me.reload} /> : null}
      {tab === 'orders' ? <Orders studentId={learner.studentId} /> : null}
      {tab === 'top' ? <Top me={learner.studentId} /> : null}
      {tab === 'history' ? (
        me.loading ? <Loading /> : !me.data?.history.length ? <Empty icon="history" title={t('Hali coin harakati yo‘q')} /> : (
          <Card pad={S.sm}>
            {me.data.history.map((h, i, arr) => (
              <Row key={h.id} last={i === arr.length - 1} title={h.reason || (h.delta > 0 ? t('Coin') : t('Xarid'))} subtitle={ddmm(h.created_at)} right={<Text style={[T.num, { fontSize: 16, color: h.delta > 0 ? C.present : C.absent }]}>{h.delta > 0 ? '+' : ''}{Number(h.delta.toFixed(2))}</Text>} />
            ))}
          </Card>
        )
      ) : null}
    </Screen>
  );
}

function Shop({ studentId, balance, onBought }: { studentId?: string; balance: number; onBought: () => void }) {
  const q = useLoad(() => coinsApi.market(studentId), [studentId]);
  const [cat, setCat] = useState<string>('');
  const [open, setOpen] = useState<Product | null>(null);
  if (q.loading) return <Loading />;
  if (q.error && !q.data) return <ErrorBox message={q.error} onRetry={q.reload} />;
  const d = q.data!;
  if (!d.enabled) return <Empty icon="bag" title={t('Market yopiq')} text={t('O‘quv markazingiz coin tizimini yoqqanda ochiladi.')} />;
  const list = d.products.filter((p) => !cat || p.category === cat);
  return (
    <>
      {d.categories.length > 1 ? <Chips value={cat} items={[{ key: '', label: t('Hammasi') }, ...d.categories.map((c) => ({ key: c, label: c }))]} onChange={setCat} /> : null}
      {!list.length ? (
        <Empty icon="bag" title={t('Hozircha mahsulot yo‘q')} />
      ) : (
        <View style={styles.grid}>
          {list.map((p, i) => {
            const out = p.stock <= 0;
            const short = p.price > balance;
            return (
              <Animated.View key={p.id} entering={FadeInDown.delay(Math.min(i, 8) * 35).duration(220)} style={styles.cellWrap}>
                <Tap onPress={() => setOpen(p)} scaleTo={0.97} accessibilityRole="button" accessibilityLabel={t('{a}, {n} coin', { a: p.name, n: p.price })}>
                  <Card pad={S.sm} style={{ gap: S.sm }}>
                    <View style={styles.pimg}>
                      {p.image ? <Image source={mediaUrl(p.image)} style={StyleSheet.absoluteFill} contentFit="cover" /> : <Icon name="bag" size={30} color={C.ink3} />}
                      {out ? <View style={styles.out}><Text style={styles.outText}>{t('Tugagan')}</Text></View> : null}
                    </View>
                    <Text style={[T.head, { fontSize: 15 }]} numberOfLines={2}>{p.name}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Icon name="coin" size={15} color={C.warn} />
                      <Text style={[T.num, { fontSize: 16, color: short ? C.ink3 : C.ink }]}>{coin(p.price)}</Text>
                    </View>
                  </Card>
                </Tap>
              </Animated.View>
            );
          })}
        </View>
      )}
      <Sheet open={!!open} title={open?.name || ''} onClose={() => setOpen(null)}>
        {open ? <Buy p={open} balance={balance} studentId={studentId} onDone={() => { setOpen(null); q.reload(); onBought(); }} /> : null}
      </Sheet>
    </>
  );
}

function Buy({ p, balance, studentId, onDone }: { p: Product; balance: number; studentId?: string; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const { role } = useAuth();
  const short = p.price - balance;
  return (
    <>
      {p.image ? <Image source={mediaUrl(p.image)} style={styles.big} contentFit="cover" /> : null}
      {p.description ? <Text style={T.body}>{p.description}</Text> : null}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={T.sub}>{t('Narxi')}</Text>
        <Text style={[T.num, { fontSize: 20 }]}>{coin(p.price)} coin</Text>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={T.sub}>{t('Qoladi')}</Text>
        <Text style={[T.num, { fontSize: 16, color: short > 0 ? C.absent : C.ink2 }]}>{short > 0 ? t('{n} yetmaydi', { n: coin(short) }) : coin(balance - p.price)}</Text>
      </View>
      <Button
        label={p.stock <= 0 ? t('Tugagan') : short > 0 ? t('Coin yetmaydi') : role === 'parent' ? t('Farzandim uchun olish') : t('Sotib olish')}
        icon="bag"
        loading={busy}
        disabled={p.stock <= 0 || short > 0}
        onPress={async () => {
          setBusy(true);
          try {
            await coinsApi.buy(p.id, studentId);
            notify(t('Buyurtma qabul qilindi — markazdan olasiz'), 'ok');
            onDone();
          } catch (e) {
            notify(e instanceof Error ? e.message : t('Xatolik'), 'bad');
          } finally {
            setBusy(false);
          }
        }}
      />
    </>
  );
}

function Orders({ studentId }: { studentId?: string }) {
  const q = useLoad(() => coinsApi.orders(studentId), [studentId]);
  if (q.loading) return <Loading />;
  if (q.error && !q.data) return <ErrorBox message={q.error} onRetry={q.reload} />;
  if (!q.data?.length) return <Empty icon="bag" title={t('Buyurtma yo‘q')} text={t('Sotib olgan sovg‘alaringiz shu yerda chiqadi.')} />;
  return (
    <Card pad={S.sm}>
      {q.data.map((o, i, arr) => (
        <Row
          key={o.id}
          last={i === arr.length - 1}
          title={o.product_name}
          subtitle={`${t('{n} coin', { n: coin(o.price) })} · ${ddmm(o.created_at)}${o.note ? ` · ${o.note}` : ''}`}
          right={o.status === 'delivered' ? <Pill tone="present" label={t('Berildi')} /> : o.status === 'cancelled' ? <Pill tone="absent" label={t('Bekor')} /> : <Pill tone="warn" label={t('Kutilmoqda')} />}
        />
      ))}
    </Card>
  );
}

function Top({ me }: { me?: string }) {
  const { user } = useAuth();
  const [scope, setScope] = useState<'group' | 'branch'>('group');
  const q = useLoad(() => coinsApi.leaderboard(scope), [scope]);
  const mine = Number(me ?? user?.id);
  return (
    <>
      <Chips value={scope} items={[{ key: 'group', label: t('Guruhim') }, { key: 'branch', label: t('Filial') }]} onChange={setScope} />
      {q.loading ? <Loading /> : !q.data?.length ? <Empty icon="trophy" title={t('Reyting bo‘sh')} /> : (
        <Card pad={S.sm}>
          {q.data.map((r, i, arr) => (
            <Row
              key={r.student_id}
              last={i === arr.length - 1}
              left={
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm }}>
                  <Text style={[T.num, { width: 26, textAlign: 'center', fontSize: 15, color: r.rank <= 3 ? C.warn : C.ink3 }]}>{r.rank}</Text>
                  <Avatar uri={mediaUrl(r.image)} person={{ first_name: r.name }} size={36} />
                </View>
              }
              title={r.student_id === mine ? `${r.name} (siz)` : r.name}
              titleStyle={r.student_id === mine ? { color: C.warn } : undefined}
              right={<Text style={[T.num, { fontSize: 16 }]}>{coin(r.coins)}</Text>}
            />
          ))}
        </Card>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  balance: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: S.md, borderRadius: R.pill, backgroundColor: '#FFD866' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: S.sm },
  cellWrap: { flexBasis: '48%', flexGrow: 1, maxWidth: '50%' },
  pimg: { aspectRatio: 1, borderRadius: R.md, backgroundColor: C.noneSoft, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  out: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingVertical: 4, backgroundColor: 'rgba(14,21,48,0.7)' },
  outText: { color: '#fff', fontSize: 12, fontWeight: '700', textAlign: 'center' },
  big: { width: '100%', aspectRatio: 1.4, borderRadius: R.md, backgroundColor: C.noneSoft },
});
