/** Each service's colour and 3D object. The site draws the same ones (components/app/services.tsx). */
export const SERVICE = {
  lessons: { face: ['#4F78FF', '#2F5BFF'], edge: '#1B3BC4', ink: '#fff', image: require('../../../assets/services/lessons.webp') },
  homework: { face: ['#8F68FF', '#7C4DFF'], edge: '#5527CF', ink: '#fff', image: require('../../../assets/services/homework.webp') },
  speaking: { face: ['#E05A2A', '#CF4410'], edge: '#972C05', ink: '#fff', image: require('../../../assets/services/speaking.webp') },
  mock: { face: ['#535ACB', '#3A3FA8'], edge: '#262A78', ink: '#fff', image: require('../../../assets/services/mock.webp') },
  journal: { face: ['#10958B', '#0B7F77'], edge: '#075A54', ink: '#fff', image: require('../../../assets/services/journal.webp') },
  support: { face: ['#D93E90', '#C2257A'], edge: '#8B1455', ink: '#fff', image: require('../../../assets/services/support.webp') },
  referral: { face: ['#EB4860', '#D92B49'], edge: '#9E1730', ink: '#fff', image: require('../../../assets/services/referral.webp') },
  market: { face: ['#FFC540', '#F5A800'], edge: '#BF7C00', ink: '#3B2300', image: require('../../../assets/services/market.webp') },
  map: { face: ['#1D9853', '#147D43'], edge: '#0B582D', ink: '#fff', image: require('../../../assets/services/map.webp') },
  ranking: { face: ['#2A87D0', '#0F6FB8'], edge: '#084E84', ink: '#fff', image: require('../../../assets/services/ranking.webp') },
  payments: { face: ['#333E7C', '#1D2450'], edge: '#0D1230', ink: '#fff', image: require('../../../assets/services/payments.webp') },
} as const satisfies Record<string, { face: readonly [string, string]; edge: string; ink: string; image: number }>;
export type ServiceKey = keyof typeof SERVICE;
