import rawJan from './data/janTrip.json';
import { digestForParty } from './pairNz';
import type { Itinerary, PartySize, TripId } from './types';

const jan = (rawJan as { itinerary: Itinerary }).itinerary;

export type EditionId = 'anz-4' | 'anz-2' | 'jan';

export interface TripChoice {
  id: EditionId;
  trip: TripId;
  party: PartySize;
  name: string;
  meta: string;
  line: string;
}

export function editionId(trip: TripId, party: PartySize): EditionId {
  if (trip === 'jan') return 'jan';
  return party === 2 ? 'anz-2' : 'anz-4';
}

function monthDay(iso: string): string {
  const [, month, day] = iso.split('-');
  return `${Number(month)} 月 ${Number(day)} 日`;
}

export function tripChoices(): TripChoice[] {
  const pair = digestForParty(2).filter((stop) => stop.region !== '成都').length;
  const first = jan.days[0];
  const last = jan.days[jan.days.length - 1];
  return [
    {
      id: 'anz-2',
      trip: 'anz',
      party: 2,
      name: '澳新 · 两人',
      meta: `24 天 · ${pair} 段`,
      line: '新西兰改走皇后镇，3 月 3 日离开。',
    },
    {
      id: 'jan',
      trip: 'jan',
      party: 4,
      name: jan.title,
      meta: `${jan.days.length} 天`,
      line: first && last ? `${monthDay(first.date)}出发，${monthDay(last.date)}结束。` : jan.destination,
    },
  ];
}
