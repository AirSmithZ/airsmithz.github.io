export type SkyTone = 'good' | 'low' | 'unknown';

export interface SkyNight {
  date: string;
  label: string;
  spot: 'gibbston' | 'tekapo';
  /** 行程里已经算好的月出前窗口，当地时间。没有无月窗口时为 null。 */
  window: { start: string; end: string } | null;
  moonNote: string;
  parties: Array<2 | 4>;
}

export const SKY_NIGHTS: SkyNight[] = [
  {
    date: '2027-02-23',
    label: '2 月 23 日 教堂外看银河',
    spot: 'tekapo',
    window: null,
    moonNote: '当晚是亏凸月，照明约 92.7%，亮月在天上时银河暗部看不清。',
    parties: [4],
  },
  {
    date: '2027-02-27',
    label: '2 月 27 日 吉布斯顿看银河',
    spot: 'gibbston',
    window: { start: '22:20', end: '23:05' },
    moonNote: '无月暗夜大约 22:20 到 23:05，月出约 23:09。',
    parties: [2],
  },
  {
    date: '2027-02-28',
    label: '2 月 28 日 吉布斯顿看银河',
    spot: 'gibbston',
    window: { start: '22:20', end: '23:45' },
    moonNote: '无月暗夜大约 22:20 到 23:45，月出约 23:48。',
    parties: [2],
  },
  {
    date: '2027-03-01',
    label: '3 月 1 日 吉布斯顿看银河',
    spot: 'gibbston',
    window: { start: '22:20', end: '00:00' },
    moonNote: '南天亮带大约 22:20 到 00:00，月出约 00:40。银心这晚没有无月窗口。',
    parties: [2, 4],
  },
];

export const SKY_SPOTS = {
  gibbston: { lat: -45.03902, lng: 168.97816, name: '吉布斯顿一带' },
  jacks: { lat: -45.0876, lng: 168.73633, name: '杰克角湖滩' },
  tekapo: { lat: -44.00335, lng: 170.48247, name: '教堂外' },
} as const;

/** 云量不高于这个百分比，算月出前云少。 */
export const LOW_CLOUD = 30;

export interface NightVerdict {
  date: string;
  label: string;
  galaxyTone: SkyTone;
  auroraTone: SkyTone;
  galaxyText: string;
  auroraText: string;
  verdict: string;
}

interface CloudSample {
  known: boolean;
  low: boolean;
  detail: string;
}

function minutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function inWindow(localIso: string, date: string, start: string, end: string): boolean {
  const day = localIso.slice(0, 10);
  const clock = localIso.slice(11, 16);
  const value = minutes(clock);
  const from = minutes(start);
  const to = minutes(end);
  if (to > from) return day === date && value >= from && value <= to;
  // 跨过午夜，例如 22:20 到次日 00:00。
  if (day === date && value >= from) return true;
  const next = new Date(`${date}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  const nextDate = next.toISOString().slice(0, 10);
  return day === nextDate && value <= to;
}

async function cloudFor(lat: number, lng: number, night: SkyNight): Promise<CloudSample> {
  if (!night.window) {
    return { known: true, low: false, detail: night.moonNote };
  }
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}` +
    `&hourly=cloud_cover&timezone=Pacific%2FAuckland&forecast_days=16`;
  try {
    const response = await fetch(url);
    if (!response.ok) return { known: false, low: false, detail: '云量暂时读不到' };
    const data = (await response.json()) as { hourly?: { time?: string[]; cloud_cover?: Array<number | null> } };
    const times = data.hourly?.time ?? [];
    const covers = data.hourly?.cloud_cover ?? [];
    const picked: number[] = [];
    times.forEach((time, index) => {
      if (!inWindow(time, night.date, night.window!.start, night.window!.end)) return;
      const value = covers[index];
      if (typeof value === 'number') picked.push(value);
    });
    if (picked.length === 0) {
      return { known: false, low: false, detail: '这晚还没有云量预报' };
    }
    const avg = picked.reduce((sum, value) => sum + value, 0) / picked.length;
    return {
      known: true,
      low: avg <= LOW_CLOUD,
      detail: `月出前窗口云量约 ${Math.round(avg)}%`,
    };
  } catch {
    return { known: false, low: false, detail: '云量暂时读不到' };
  }
}

interface KpSample {
  known: boolean;
  kp: number | null;
}

function nzLocalToUtc(date: string, hhmm: string): number {
  // 2 月底新西兰是夏令时，UTC+13。
  const [h, m] = hhmm.split(':').map(Number);
  const utc = Date.parse(`${date}T00:00:00Z`) + (h * 60 + m - 13 * 60) * 60_000;
  return utc;
}

async function kpFor(night: SkyNight): Promise<KpSample> {
  if (!night.window) return { known: false, kp: null };
  try {
    const response = await fetch('https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json');
    if (!response.ok) return { known: false, kp: null };
    const rows = (await response.json()) as Array<{ time_tag?: string; kp?: number }>;
    const start = nzLocalToUtc(night.date, night.window.start);
    let end = nzLocalToUtc(night.date, night.window.end);
    if (end <= start) end += 24 * 60 * 60_000;
    const hits: number[] = [];
    for (const row of rows) {
      if (!row.time_tag || typeof row.kp !== 'number') continue;
      const stamp = Date.parse(row.time_tag.endsWith('Z') ? row.time_tag : `${row.time_tag}Z`);
      if (!Number.isFinite(stamp)) continue;
      // 预报是 3 小时一段，落在窗口前后 3 小时内就算覆盖这晚。
      if (stamp >= start - 3 * 60 * 60_000 && stamp <= end + 3 * 60 * 60_000) hits.push(row.kp);
    }
    if (hits.length === 0) return { known: false, kp: null };
    return { known: true, kp: Math.max(...hits) };
  } catch {
    return { known: false, kp: null };
  }
}

export async function loadNightVerdicts(party: 2 | 4): Promise<NightVerdict[]> {
  const nights = SKY_NIGHTS.filter((night) => night.parties.includes(party));
  const verdicts: NightVerdict[] = [];
  for (const night of nights) {
    const spot = night.spot === 'tekapo' ? SKY_SPOTS.tekapo : SKY_SPOTS.gibbston;
    const [cloud, jacksCloud, kp] = await Promise.all([
      cloudFor(spot.lat, spot.lng, night),
      cloudFor(SKY_SPOTS.jacks.lat, SKY_SPOTS.jacks.lng, night),
      kpFor(night),
    ]);
    const moonless = night.window != null;

    let galaxyTone: SkyTone = 'unknown';
    let galaxyText = '银河条件未知';
    if (!moonless) {
      galaxyTone = 'low';
      galaxyText = '这晚月亮亮，不值得专门开过去看银河';
    } else if (!cloud.known) {
      galaxyTone = 'unknown';
      galaxyText = cloud.detail;
    } else if (!cloud.low) {
      galaxyTone = 'low';
      galaxyText = `${cloud.detail}，云多，不值得专门开过去`;
    } else {
      galaxyTone = 'good';
      galaxyText = `${cloud.detail}，月出前云少，可去吉布斯顿`;
    }

    let auroraTone: SkyTone = 'unknown';
    let auroraText = '极光条件未知';
    if (!kp.known || kp.kp == null) {
      auroraTone = 'unknown';
      auroraText = '这晚的地磁预报还没有，极光先不判断';
    } else if (kp.kp < 5) {
      auroraTone = 'low';
      auroraText = `Kp ${kp.kp}，今晚极光机会低`;
    } else if (!jacksCloud.known) {
      auroraTone = 'unknown';
      auroraText = `Kp ${kp.kp}，有磁暴，但杰克角这晚的云量还不知道`;
    } else if (!jacksCloud.low) {
      auroraTone = 'low';
      auroraText = `Kp ${kp.kp}，有磁暴，但杰克角${jacksCloud.detail}，云多`;
    } else {
      auroraTone = 'good';
      auroraText = `Kp ${kp.kp}，有磁暴，可去杰克角朝南看`;
    }

    let verdict = '条件还不全，先不判断值不值得去。';
    if (galaxyTone === 'good' && auroraTone === 'good') {
      verdict = '月出前云少，而且有磁暴，可去杰克角朝南看。';
    } else if (galaxyTone === 'good') {
      verdict = '月出前云少，可去吉布斯顿。';
    } else if (galaxyTone === 'low') {
      verdict = moonless ? '云多，不值得专门开过去。' : '月亮已经上来或这晚没有无月窗口，不值得专门开过去。';
    } else if (auroraTone === 'good') {
      verdict = '有磁暴，可去杰克角朝南看。';
    }

    verdicts.push({
      date: night.date,
      label: night.label,
      galaxyTone,
      auroraTone,
      galaxyText,
      auroraText,
      verdict,
    });
  }
  return verdicts;
}
