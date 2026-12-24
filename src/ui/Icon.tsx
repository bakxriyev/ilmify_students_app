import { SymbolView } from 'expo-symbols';
import type { SFSymbol } from 'sf-symbols-typescript';
import type { ColorValue, StyleProp, ViewStyle } from 'react-native';
import type { AndroidSymbol } from 'expo-symbols';

/** One icon set: SF Symbols on iOS, Material Symbols on Android and web. */
export const ICONS = {
  home: { sf: 'house.fill', md: 'home' },
  calendar: { sf: 'calendar', md: 'calendar_month' },
  wallet: { sf: 'creditcard.fill', md: 'account_balance_wallet' },
  trophy: { sf: 'trophy.fill', md: 'emoji_events' },
  person: { sf: 'person.crop.circle.fill', md: 'person' },
  snow: { sf: 'snowflake', md: 'ac_unit' },
  bell: { sf: 'bell.fill', md: 'notifications' },
  groups: { sf: 'person.3.fill', md: 'groups' },
  pin: { sf: 'mappin.and.ellipse', md: 'location_on' },
  map: { sf: 'map.fill', md: 'map' },
  invite: { sf: 'person.badge.plus', md: 'person_add' },
  booking: { sf: 'calendar.badge.clock', md: 'event_available' },
  gift: { sf: 'gift.fill', md: 'redeem' },
  share: { sf: 'square.and.arrow.up', md: 'share' },
  percent: { sf: 'percent', md: 'percent' },
  money: { sf: 'banknote.fill', md: 'payments' },
  check: { sf: 'checkmark', md: 'check' },
  checkCircle: { sf: 'checkmark.circle.fill', md: 'check_circle' },
  xCircle: { sf: 'xmark.circle.fill', md: 'cancel' },
  phone: { sf: 'phone.fill', md: 'call' },
  chevronRight: { sf: 'chevron.right', md: 'chevron_right' },
  chevronLeft: { sf: 'chevron.left', md: 'chevron_left' },
  logout: { sf: 'rectangle.portrait.and.arrow.right', md: 'logout' },
  lock: { sf: 'lock.fill', md: 'lock' },
  clock: { sf: 'clock.fill', md: 'schedule' },
  door: { sf: 'door.left.hand.open', md: 'meeting_room' },
  school: { sf: 'graduationcap.fill', md: 'school' },
  family: { sf: 'figure.2.and.child.holdinghands', md: 'family_restroom' },
  camera: { sf: 'camera.fill', md: 'photo_camera' },
  search: { sf: 'magnifyingglass', md: 'search' },
  checkAll: { sf: 'checkmark.circle', md: 'done_all' },
  close: { sf: 'xmark', md: 'close' },
  eye: { sf: 'eye', md: 'visibility' },
  eyeOff: { sf: 'eye.slash', md: 'visibility_off' },
  refresh: { sf: 'arrow.clockwise', md: 'refresh' },
  offline: { sf: 'wifi.slash', md: 'wifi_off' },
  coin: { sf: 'dollarsign.circle.fill', md: 'monetization_on' },
  absent: { sf: 'calendar.badge.exclamationmark', md: 'event_busy' },
  news: { sf: 'newspaper.fill', md: 'newspaper' },
  arrived: { sf: 'figure.walk.arrival', md: 'how_to_reg' },
  error: { sf: 'exclamationmark.triangle.fill', md: 'error' },
  pending: { sf: 'ellipsis.circle.fill', md: 'pending' },
  trend: { sf: 'chart.line.uptrend.xyaxis', md: 'trending_up' },
  chat: { sf: 'bubble.left.and.bubble.right.fill', md: 'forum' },
  send: { sf: 'arrow.up', md: 'arrow_upward' },
  attach: { sf: 'paperclip', md: 'attach_file' },
  photo: { sf: 'photo.fill', md: 'image' },
  file: { sf: 'doc.fill', md: 'description' },
  table: { sf: 'tablecells.fill', md: 'table_chart' },
  reply: { sf: 'arrowshape.turn.up.left.fill', md: 'reply' },
  copy: { sf: 'doc.on.doc', md: 'content_copy' },
  message: { sf: 'bubble.left.fill', md: 'chat_bubble' },
  support: { sf: 'headphones', md: 'support_agent' },
  people: { sf: 'person.2.fill', md: 'group' },
  pushpin: { sf: 'pin.fill', md: 'push_pin' },
  edit: { sf: 'pencil', md: 'edit' },
  trash: { sf: 'trash', md: 'delete' },
  history: { sf: 'clock.arrow.circlepath', md: 'history' },
  heart: { sf: 'heart', md: 'favorite' },
  heartFill: { sf: 'heart.fill', md: 'favorite' },
  play: { sf: 'play.fill', md: 'play_arrow' },
  pause: { sf: 'pause.fill', md: 'pause' },
  volumeOff: { sf: 'speaker.slash.fill', md: 'volume_off' },
  volumeOn: { sf: 'speaker.wave.2.fill', md: 'volume_up' },
  book: { sf: 'book.fill', md: 'menu_book' },
  layers: { sf: 'square.stack.3d.up.fill', md: 'layers' },
  bag: { sf: 'bag.fill', md: 'shopping_bag' },
  mic: { sf: 'mic.fill', md: 'mic' },
  star: { sf: 'star.fill', md: 'star' },
  plus: { sf: 'plus', md: 'add' },
  film: { sf: 'film.fill', md: 'movie' },
  video: { sf: 'play.rectangle.fill', md: 'smart_display' },
  homework: { sf: 'doc.text.fill', md: 'assignment' },
  quiz: { sf: 'list.clipboard.fill', md: 'quiz' },
} as const satisfies Record<string, { sf: SFSymbol; md: AndroidSymbol }>;

export type IconName = keyof typeof ICONS;

export function Icon({
  name,
  size = 22,
  color,
  style,
  weight = 'semibold',
}: {
  name: IconName;
  size?: number;
  color: ColorValue;
  style?: StyleProp<ViewStyle>;
  weight?: 'regular' | 'medium' | 'semibold' | 'bold';
}) {
  const i = ICONS[name];
  return (
    <SymbolView
      name={{ ios: i.sf, android: i.md, web: i.md }}
      size={size}
      tintColor={color}
      weight={weight}
      style={style}
      resizeMode="scaleAspectFit"
    />
  );
}
