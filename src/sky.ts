import anzSkies from './data/dayWeather.json';
import janSkies from './data/janDayWeather.json';
import { activeTrip } from './activeTrip';

export interface DaySky {
  emoji: string;
  text: string;
  temp_min: number;
  temp_max: number;
}

function skyFile(): { days: Record<string, DaySky | undefined>; mock?: unknown; note?: unknown } {
  return activeTrip() === 'jan' ? janSkies : anzSkies;
}

export function skyFor(date: string): DaySky | null {
  const row = skyFile().days[date];
  if (!row?.emoji || !row.text) return null;
  if (typeof row.temp_min !== 'number' || typeof row.temp_max !== 'number') return null;
  return row;
}

export function weatherNote(): string {
  const note = skyFile().note;
  return typeof note === 'string' ? note.trim() : '';
}

/** 只有示意天气才提示。真预报没有 mock。 */
export function weatherIsMock(): boolean {
  return skyFile().mock === true && weatherNote().length > 0;
}

export function skyTitle(sky: DaySky): string {
  return `${sky.text}，${sky.temp_min}–${sky.temp_max}°`;
}
