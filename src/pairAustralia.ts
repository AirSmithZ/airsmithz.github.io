import type { CostQuote, DayPlan, Itinerary, QuoteCurrency, TripEdge, TripNode } from './types';
import roads from './data/pairAusRoads.json';

const roadOf = roads as unknown as Record<string, [number, number][]>;

/**
 * 两人版澳洲增补：悉尼第三天、墨尔本菲利普岛一日团，并按 IT-08 直接顺延后续日期。
 * 不改 anzTrip.json；四人 seedDoc(4) 不走这里。
 */

const WEEKDAY = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'] as const;

const HOTEL_SYD = { lat: -33.86923, lng: 151.20629 };
const ICEBERGS = { lat: -33.8952732, lng: 151.2744078 };
const BRONTE = { lat: -33.9036232, lng: 151.2682923 };
const FISH = { lat: -33.8743796, lng: 151.1906679 };
const QVB = { lat: -33.8714355, lng: 151.2066693 };
const ST_MARY = { lat: -33.8712437, lng: 151.2133629 };
const MEL_HOTEL = { lat: -37.81586, lng: 144.96603 };
const MARU = { lat: -38.417974, lng: 145.521114 };
const PENGUIN = { lat: -38.5089712, lng: 145.1487723 };

function quote(
  item: string,
  currency: QuoteCurrency,
  perPerson: number | null,
  party: number | null,
  inTotal: boolean,
  note?: string,
): CostQuote {
  return { item, currency, per_person: perPerson, party, in_total: inTotal, note };
}

function addDays(date: string, delta: number): string {
  const [y, m, d] = date.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function weekdayOf(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return WEEKDAY[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

function shiftDayDates(days: DayPlan[], fromIndex: number, delta: number): void {
  for (let i = fromIndex; i < days.length; i += 1) {
    days[i].date = addDays(days[i].date, delta);
    days[i].weekday = weekdayOf(days[i].date);
  }
}

function reindex(days: DayPlan[]): void {
  days.forEach((day, i) => {
    day.day_index = i + 1;
  });
}

function place(
  id: string,
  name: string,
  category: TripNode['category'],
  at: { lat: number; lng: number },
  extra: Partial<TripNode> = {},
): TripNode {
  return {
    id,
    name,
    category,
    lat: at.lat,
    lng: at.lng,
    is_optional: false,
    tips: [],
    cost_quotes: [],
    region: '悉尼',
    coord_confidence: 'high',
    coord_source: 'Nominatim 2026-12-16',
    ...extra,
  };
}

function hop(
  id: string,
  from: string,
  to: string,
  mode: TripEdge['transport_mode'],
  minutes: number,
  label: string,
  meters?: number,
  geometry?: [number, number][],
  routeSource?: string,
): TripEdge {
  const edge: TripEdge = {
    id,
    from,
    to,
    type: 'primary',
    transport_mode: mode,
    duration_minutes: minutes,
    distance_meters: meters,
    label,
    route_source: routeSource ?? (geometry ? 'OSRM 2026-12-16' : 'estimate'),
  };
  if (geometry) edge.geometry = geometry;
  return edge;
}

function sydneyDay3(dayIndex: number, date: string): DayPlan {
  const hotelTips = [
    '仍住 Luxury Stay。两人版多住第三晚，退房改到 2 月 17 日。Booking.com 2026-12-17 对 2/14–2/17 仍不可订，第三晚不另写确认报价。',
    '当天动线：上午邦迪 Icebergs + 一段悬崖步道；中午鱼市场；下午 QVB → 海德公园 → 圣玛丽大教堂。',
    '餐饮：抵达日已挂唐人街 / Messina 可选节点；本日鱼市场海鲜见鱼市场 tips。价格未核实。',
  ];

  return {
    day_index: dayIndex,
    date,
    weekday: weekdayOf(date),
    label: '邦迪 Icebergs、海岸步道、鱼市场、QVB、大教堂',
    region: '悉尼',
    nodes: [
      place('p2-syd3-hotel', 'Luxury Stay in Sydney CBD', 'hotel', HOTEL_SYD, {
        tips: hotelTips,
        address: undefined,
        coord_source: '澳新行程整理',
        cost_label: '3 晚房价：Booking 显示所选日期不可订',
        cost_quotes: [
          quote('悉尼第三晚', 'AUD', null, null, false, '两人版新增一晚；未核实前不计入合计'),
        ],
        dwell_basis: 'skip',
        dwell_note: '不估停留：住处，不是一处游览',
      }),
      place('p2-syd3-icebergs', 'Bondi Icebergs Pool', 'attraction', ICEBERGS, {
        name_en: 'Bondi Icebergs Club',
        address: '1 Notts Avenue, Bondi Beach',
        play: 'city',
        tips: [
          '参考成人 A$10、儿童 A$7、家庭 A$30；毛巾 / 储物柜各约 A$5。出行日复核开放与周四清洁闭馆。',
          '票价为社交/官网线索，未核实前不计入合计。',
        ],
        cost_quotes: [
          quote('Icebergs 成人票', 'AUD', null, null, false, '参考约 A$10；未核实'),
        ],
      }),
      place('p2-syd3-bronte', 'Bondi → Bronte 海岸步道', 'attraction', BRONTE, {
        play: 'nature',
        is_optional: true,
        tips: [
          '免费。攻略约 2.5 km、轻松节奏 45–60 分钟；可选不走全程。',
          '终点按 Bronte Beach 标定；不采用 OSRM 人行捷径冒充悬崖步道几何。',
        ],
        cost_quotes: [quote('免费', 'AUD', 0, 0, true)],
      }),
      place('p2-syd3-fish', 'Sydney Fish Market', 'attraction', FISH, {
        name_en: 'Sydney Fish Market',
        address: '1 Bridge Road, Glebe',
        play: 'city',
        tips: [
          '入场免费。新址交通参考：L1 Wentworth Park 约 400 m，Harris Street 公交约 550 m。',
          '餐饮消费只作备注，不固化摊位价格。摊位营业时间出行日复核。',
        ],
        cost_quotes: [quote('入场免费', 'AUD', 0, 0, true)],
      }),
      place('p2-syd3-qvb', 'QVB', 'attraction', QVB, {
        name_en: 'Queen Victoria Building',
        address: '455 George Street',
        play: 'city',
        tips: [
          '免费参观。周一至周三 / 周五 / 周六 09:00–18:00，周四 09:00–21:00，周日 11:00–17:00；节假日复核。',
        ],
        cost_quotes: [quote('免费', 'AUD', 0, 0, true)],
      }),
      place('p2-syd3-stmary', "St Mary's Cathedral", 'attraction', ST_MARY, {
        address: "2 St Mary's Road",
        play: 'city',
        tips: [
          '免费。宗教场所有着装要求；避开礼拜高峰。',
          '从 QVB 步行经海德公园到大教堂。基线 2 月 14 日已有海德公园节点，这里不重复创建同名景点，只作步行衔接。',
        ],
        cost_quotes: [quote('免费', 'AUD', 0, 0, true)],
      }),
      place('p2-syd3-back', '回到公寓', 'hotel', HOTEL_SYD, {
        tips: ['当晚仍住 Luxury Stay。'],
        coord_source: '澳新行程整理',
        dwell_basis: 'skip',
        dwell_note: '不估停留：住处，不是一处游览',
      }),
    ],
    edges: [
      hop(
        'e-p2-syd3-hotel-ice',
        'p2-syd3-hotel',
        'p2-syd3-icebergs',
        'bus',
        16,
        '公交 / 拼车过湾到邦迪。OSRM 驾车路网约 9.5 公里、16 分钟，不作公交轨迹',
        9498,
        undefined,
        'OSRM driving 2026-12-16（路网参考，非公交轨迹）',
      ),
      hop(
        'e-p2-syd3-ice-bronte',
        'p2-syd3-icebergs',
        'p2-syd3-bronte',
        'walk',
        50,
        '海岸步道，攻略约 2.5 km、45–60 分钟轻松节奏。不采用 OSRM 人行捷径几何',
        2500,
        undefined,
        'guide estimate 2026-12-16；未写入伪步道几何',
      ),
      hop(
        'e-p2-syd3-bronte-fish',
        'p2-syd3-bronte',
        'p2-syd3-fish',
        'bus',
        14,
        '跨区回 Glebe 鱼市场。OSRM 驾车路网约 9.7 公里、14 分钟，不作公交轨迹',
        9705,
        undefined,
        'OSRM driving 2026-12-16（路网参考，非公交轨迹）',
      ),
      hop(
        'e-p2-syd3-fish-qvb',
        'p2-syd3-fish',
        'p2-syd3-qvb',
        'bus',
        4,
        '鱼市场到 CBD QVB。OSRM 驾车路网约 2.3 公里、4 分钟，不作公交轨迹',
        2324,
        undefined,
        'OSRM driving 2026-12-16（路网参考，非公交轨迹）',
      ),
      hop(
        'e-p2-syd3-qvb-stmary',
        'p2-syd3-qvb',
        'p2-syd3-stmary',
        'walk',
        12,
        '步行经海德公园到圣玛丽大教堂。OSRM 步行约 1.0 公里；环线按轻松节奏留到约 12 分钟',
        1003,
        roadOf['e-p2-syd3-qvb-stmary'],
        'OSRM foot 2026-12-16',
      ),
      hop(
        'e-p2-syd3-stmary-hotel',
        'p2-syd3-stmary',
        'p2-syd3-back',
        'walk',
        15,
        '步行回公寓。OSRM 步行约 1.2 公里',
        1226,
        roadOf['e-p2-syd3-stmary-hotel'],
        'OSRM foot 2026-12-16',
      ),
    ],
  };
}

function philipIslandDay(dayIndex: number, date: string): DayPlan {
  return {
    day_index: dayIndex,
    date,
    weekday: weekdayOf(date),
    label: '菲利普岛一日团：Maru + 企鹅归巢',
    region: '墨尔本',
    nodes: [
      place('p2-phil-hotel', 'Absolute Collins Apartments', 'hotel', MEL_HOTEL, {
        region: '墨尔本',
        coord_source: '澳新行程整理',
        tips: [
          '仍住 Absolute Collins。两人版墨尔本含菲利普岛 + City walk，退房改到 2 月 21 日。',
          '今日抱团一日团，不按自驾写路线。接送暂定酒店 Absolute Collins（用户已确认口径），墨尔本市区内一般可接送。',
          '运营商候选（未预订）：Visit Melbourne 登记的 Extragreen Holidays Group 一日团，成人约 133–196 澳元，页面写明含 Maru + 企鹅归巢门票与空调大巴；集合点为市区定点（Grand Hyatt / Lonsdale 等），是否改酒店上门以下单页为准。另有 Extragreen 私人团页面写 CBD 可接，但 Maru 为自费，与上者不是同一含票口径。',
        ],
        dwell_basis: 'skip',
        dwell_note: '不估停留：住处，不是一处游览',
      }),
      place('p2-phil-meet', '酒店接送（Absolute Collins）', 'transit', MEL_HOTEL, {
        region: '墨尔本',
        address: 'Absolute Collins Apartments（暂定酒店接送；市区内一般可接送）',
        tips: [
          '集合/上下车暂定酒店 Absolute Collins（用户已确认口径），墨尔本市区内一般可接送。',
          '候选 Extragreen Holidays Group 公开集合点在 CBD 定点；若选该团需确认能否改酒店接。发车时刻与取消政策以下单页为准，未预订。',
          '坐标用 Absolute Collins 已有住宿坐标，不再用 Federation Square 占位。',
        ],
        coord_confidence: 'high',
        coord_source: '澳新行程整理（与 Absolute Collins 同坐标）',
      }),
      place('p2-phil-maru', 'Maru Koala & Animal Park', 'attraction', MARU, {
        region: '墨尔本',
        address: '1650 Bass Highway, Grantville',
        play: 'animal',
        tips: [
          '开放参考 09:30–17:30，闭园前 1 小时停止入场。距墨尔本约 60 分钟、距企鹅岛约 15 分钟。',
          '普通入园票与 Quokka 互动体验分开报价；15:15 场次来自收藏笔记，必须回官网核对。',
        ],
        cost_quotes: [
          quote('Maru 普通入园票', 'AUD', 33, 66, false, '官网 marukoalapark.com.au/maru-pricing 2026-12-17：成人 A$33（价目自 2024-12-27 起）。若一日团已含门票则不另付；不计入已确认总额。与 Quokka 体验分开'),
          quote('Maru Quokka 互动体验', 'AUD', null, null, false, '可选；场次/年龄/价格未核实'),
        ],
      }),
      place('p2-phil-quokka', 'Maru Quokka 互动体验', 'attraction', MARU, {
        region: '墨尔本',
        play: 'animal',
        is_optional: true,
        tips: [
          '可选。与入园票分开。收藏笔记 15:15 场次待官网 / 预订页核对容量与年龄限制。',
        ],
        cost_quotes: [
          quote('Quokka 互动体验', 'AUD', null, null, false, '未核实，不计入合计'),
        ],
      }),
      place('p2-phil-penguin', 'Phillip Island Penguin Parade', 'attraction', PENGUIN, {
        region: '墨尔本',
        address: '1019 Ventnor Road, Summerlands',
        play: 'animal',
        tips: [
          '墨尔本出发约 90–120 分钟，过桥后到观景台约 20 分钟。每晚日落前后归巢。',
          '普通观景与升级观景档位分开。官网预订页 2026-12-17 展示的是当前日期价（如 3 Park Pass General Viewing From A$58.50），不是 2027-02-19 出行日锁价；出行日票价未核实。若选含票一日团则不另购。旺季夜间返程预留缓冲。',
        ],
        cost_quotes: [
          quote('企鹅归巢普通观景', 'AUD', null, null, false, '2027-02-19 出行日未锁价；官网现价仅作参考，不写入确认价'),
          quote('企鹅归巢升级观景', 'AUD', null, null, false, '未核实；可选升级'),
        ],
      }),
      place('p2-phil-back', '回到 Absolute Collins', 'hotel', MEL_HOTEL, {
        region: '墨尔本',
        coord_source: '澳新行程整理',
        tips: [
          '团车返程按酒店接送送回 Absolute Collins。到达时刻未核实。',
        ],
        dwell_basis: 'skip',
        dwell_note: '不估停留：住处，不是一处游览',
      }),
    ],
    edges: [
      hop(
        'e-p2-phil-hotel-meet',
        'p2-phil-hotel',
        'p2-phil-meet',
        'walk',
        0,
        '酒店接送出发。运营商确认前不写确认公里与时长',
        undefined,
        undefined,
        'pending operator meetup',
      ),
      hop(
        'e-p2-phil-meet-maru',
        'p2-phil-meet',
        'p2-phil-maru',
        'bus',
        0,
        '团车：酒店接送点 → Maru。不按自驾路线写几何',
        undefined,
        undefined,
        'day tour bus; geometry omitted pending operator',
      ),
      hop(
        'e-p2-phil-maru-quokka',
        'p2-phil-maru',
        'p2-phil-quokka',
        'walk',
        0,
        '园内步行到 Quokka 体验（可选）',
        undefined,
        undefined,
        'on-site',
      ),
      hop(
        'e-p2-phil-quokka-penguin',
        'p2-phil-quokka',
        'p2-phil-penguin',
        'bus',
        0,
        '团车：Maru → Penguin Parade。不按自驾路线写几何',
        undefined,
        undefined,
        'day tour bus; geometry omitted pending operator',
      ),
      hop(
        'e-p2-phil-penguin-back',
        'p2-phil-penguin',
        'p2-phil-back',
        'bus',
        0,
        '团车返程市区 / 酒店。夜间返程预留缓冲；轨迹待运营商',
        undefined,
        undefined,
        'day tour bus; geometry omitted pending operator',
      ),
    ],
  };
}

function patchSydneyStay(days: DayPlan[]): void {
  for (const day of days) {
    for (const node of day.nodes) {
      if (node.id === 'd20270214-n6') {
        node.tips = [
          '先入住放行李，住到 2 月 17 日（两人版 3 晚）。Booking.com 2026-12-17 再查：Luxury Stay in Sydney CBD 对 2/14–2/17 仍不可订；近邻参考 2/15–2/17 两晚起价约 1125.91 澳元、单晚约 633–658 澳元。不把近邻价写成确认价；旧四人列表价继续标未重查。',
          ...(node.tips ?? []).filter((tip) => !tip.includes('住到')),
        ];
      }
      if (node.id === 'd20270215-n1' || node.id === 'p2-syd3-hotel') {
        const tips = (node.tips ?? []).filter((tip) => !tip.startsWith('仍住') && !tip.includes('Booking.com 2026-12'));
        node.tips = [
          '仍住 Luxury Stay，住到 2 月 17 日。Booking.com 2026-12-17：所选 3 晚仍不可订，第三晚无确认价。',
          ...tips,
        ];
      }
    }
  }
}

function patchMelbourneStay(days: DayPlan[]): void {
  const stayNote =
    'Booking.com 2026-12-17：Absolute Collins Apartments，2 成人 1 间，2027-02-17 入住至 02-20 退房共 3 晚；One-Bedroom Superior Apartment 标价 938 澳元 + 税费 70 澳元 = 1008 澳元。未下单。押金另计 300 澳元（离店后退还规则以店方为准）。';
  const included = quote(
    '已计入 2 月 17 日入住当晚的住宿报价',
    'AUD',
    null,
    null,
    false,
    '旧 3 晚 1008 澳元记在入住当晚，现为 4 晚未重查，且不计入合计；这里不重复计入',
  );
  for (const day of days) {
    for (const node of day.nodes) {
      if (node.id === 'd20270216-n3') {
        node.tips = [
          '入住，住到 2 月 21 日（两人版含菲利普岛日和 City walk，共 4 晚）。旧报价按 3 晚，4 晚未重查。' + stayNote,
          ...(node.tips ?? []).filter((tip) => !tip.includes('住到') && !tip.includes('Booking.com')),
        ];
        node.cost_label = '墨尔本公寓：旧 3 晚 1008 澳元报价（现 4 晚未重查，不计入）';
        node.cost_quotes = [
          quote(
            '墨尔本 Absolute Collins（旧 3 晚报价，现 4 晚未重查）',
            'AUD',
            504,
            1008,
            false,
            '旧 3 晚报价，未按 4 晚（2/17–2/21）重查，不计入已确认总额。' + stayNote,
          ),
        ];
      }
      if (node.id === 'd20270217-n1') {
        const tips = node.tips ?? [];
        if (!tips.some((tip) => tip.includes('住到 2 月 21'))) {
          node.tips = ['仍住 Absolute Collins，住到 2 月 21 日。旧 3 晚报价已记在 2 月 17 日入住当晚，现为 4 晚未重查。', ...tips];
        }
        // 保留十二使徒团等非住宿报价，只替换旧四人住宿分摊
        const kept = (node.cost_quotes ?? []).filter((q) => !/公寓|住宿|Absolute/.test(q.item));
        node.cost_quotes = [...kept, included];
      }
      if (node.id === 'd20270217-n6') {
        const tips = node.tips ?? [];
        if (!tips.some((tip) => tip.includes('住到 2 月 21'))) {
          node.tips = ['仍住 Absolute Collins，住到 2 月 21 日。', ...tips];
        }
      }
      if (node.id === 'p2-phil-hotel') {
        const tips = (node.tips ?? []).filter((tip) => !tip.includes('已计入 2 月 17'));
        if (!tips.some((tip) => tip.includes('旧 3 晚报价已记'))) {
          node.tips = ['旧 3 晚报价已记在 2 月 17 日入住当晚，现为 4 晚未重查。', ...tips];
        }
        node.cost_label = '已计入 2 月 17 日入住当晚的住宿报价（旧 3 晚价，4 晚未重查）';
        node.cost_quotes = [included];
      }
    }
  }
}
function annotateShiftedFlights(days: DayPlan[]): void {
  for (const day of days) {
    if (day.date === '2027-02-17' && day.region === '墨尔本') {
      day.label = '06:00–07:35 飞墨尔本。市区步行';
      for (const node of day.nodes) {
        if (node.id === 'd20270216-s1') {
          node.tips = [
            '退房。06:00 起飞（捷星 JQ501），国内航班按起飞前 2 小时，04:00 前到机场。当天周三；凌晨火车在高峰（工作日 6:30–10:00）之前，按非高峰。',
          ];
        }
        if (node.id === 'd20270216-s2') {
          node.tips = (node.tips ?? []).map((tip) =>
            tip.includes('这一趟按高峰')
              ? tip
                  .replace('这一趟按高峰 22.94 澳元。', '这一趟在凌晨、高峰之前，按非高峰计；具体票价以下单页为准。')
                  .replace('这一趟按高峰', '这一趟在凌晨、高峰之前，按非高峰')
              : tip,
          );
        }
        if (node.id === 'd20270216-s3') {
          node.start_time = '06:00';
          node.name = '悉尼机场';
          node.tips = [
            '06:00 捷星 JQ501 直飞墨尔本图拉马林，07:35 到。Kayak 2026-12-16 性价比首选（页面 1 位乘客，USD）：单人约 59 美元。未出票。',
            '旧行程 JQ511 09:35–11:10 的人民币价不沿用为 JQ501 确认价；本班未计入已确认总额。',
          ];
          node.cost_label = '悉尼→墨尔本 JQ501，Kayak 约 USD 59/人，未计入';
          node.cost_quotes = [
            {
              item: '悉尼→墨尔本，捷星 JQ501',
              currency: 'AUD',
              per_person: null,
              party: null,
              in_total: false,
              note: 'Kayak 2026-12-16：单人约 USD 59（页面 1 位乘客）。未出票，不计入已确认总额。旧班次 JQ511 的人民币价不沿用。',
            },
          ];
        }
        if (node.id === 'd20270216-n1') {
          node.start_time = '07:35';
          node.tips = (node.tips ?? []).map((tip) =>
            tip.startsWith('11:10 落地') ? tip.replace('11:10 落地', '07:35 落地') : tip,
          );
          if (!(node.tips ?? []).some((t) => t.includes('07:35'))) {
            node.tips = ['07:35 落地，15:00 前算半天。市区这一圈从公寓出发。', ...(node.tips ?? []).filter((t) => !t.includes('落地'))];
          }
        }
      }
      for (const edge of day.edges) {
        if (edge.id === 'e-d20270216-s3-d20270216-n1' || (edge.from === 'd20270216-s3' && edge.to === 'd20270216-n1')) {
          edge.label = '飞机，捷星 JQ501，06:00–07:35，1 小时 35 分';
        }
      }
    }

    if (day.date === '2027-02-21' && day.region === '霍巴特') {
      day.label = '06:50–08:05 飞霍巴特。市区，不去集市';
      for (const node of day.nodes) {
        if (node.id === 'd20270218-n1') {
          node.tips = [
            '退房。06:50 起飞（捷星 JQ701），按起飞前 2 小时，04:50 前到机场。SkyBus 4:00 起有车。航班日期已按 2 月 21 日复核（Kayak 2026-12-17），未出票。',
          ];
        }
        if (node.id === 'd20270218-n3') {
          node.tips = [
            ...(node.tips ?? []).filter((t) => !t.includes('Kayak') && !t.includes('JQ701')),
            'Kayak 2026-12-17 按 2 月 21 日查：捷星 06:50–08:05 直飞（时刻与 JQ701 公开时刻表一致，flight.info 写有效至 2027-03-06），单人约 99 美元（页面 1 位乘客，Economy）。同日 Kayak Best/最便宜是晚班维珍约 96 美元（22:10–23:30），不适合同日市区，故仍用早班。未出票。',
          ];
        }
        if (node.id === 'd20270218-n4') {
          node.start_time = '08:05';
          node.tips = [
            ...(node.tips ?? []).filter((t) => !t.includes('Kayak') && !t.includes('JQ701')),
            '08:05 到。Kayak 2026-12-17：早班捷星约 USD 99/人（1 位乘客页）；未出票，不计入已确认总额。',
          ];
          node.cost_label = '墨尔本→霍巴特 JQ701，Kayak 约 USD 99/人，未计入';
          node.cost_quotes = [
            quote(
              '墨尔本→霍巴特，捷星 JQ701',
              'AUD',
              null,
              null,
              false,
              'Kayak 2026-12-17：单人约 USD 99（页面 1 位乘客）。未出票，不计入已确认总额。',
            ),
          ];
        }
      }
      for (const edge of day.edges) {
        if (edge.from === 'd20270218-n3' && edge.to === 'd20270218-n4') {
          edge.label = '飞机，捷星 JQ701，06:50–08:05，约 1 小时 15 分';
          edge.route_source = 'Kayak 2026-12-17；未出票';
        }
      }
    }
  }
}

function mapTips(node: TripNode, fn: (tip: string) => string): void {
  node.tips = (node.tips ?? []).map(fn);
}

/** 两人版顺延后，把基线里错位的日期/星期/航线标签改对；不改四人基线原文。 */
function fixStalePairTexts(days: DayPlan[]): void {
  for (const day of days) {
    for (const node of day.nodes) {
      // 凯恩斯到达：落地 13:30，不是 8:20
      if (node.id === 'd20270210-n5') {
        mapTips(node, (tip) => tip.replace('8:20 落地在这个时段里', '13:30 落地在这个时段里'));
        for (const q of node.cost_quotes ?? []) {
          if (q.note?.includes('2 月 21 日去机场')) {
            q.note = q.note.replace('2 月 21 日去机场改出租车', '2 月 14 日去机场改出租车');
          }
        }
      }
      if (node.id === 'd20270210-n4' && node.cost_label?.includes('悉尼→凯恩斯')) {
        node.cost_label = '香港经悉尼→凯恩斯机票（价记在前一天），人均 533 元';
      }

      // 2/12 替补日：出海日是 2/11；后续固定项是 13 日袋鼠谷、14 日飞悉尼
      if (node.id === 'd20270212-n1') {
        mapTips(node, (tip) => {
          if (!tip.includes('18 日的船') && !tip.includes('古堡仍放在')) return tip;
          return '仍住 Aveline。11 日的船如果取消，这一天改出海，节点与 11 日相同，从公寓出发再走回公寓。13 日袋鼠谷与 14 日飞悉尼早班没有可改日。船能开的话，人留在公寓，没有别的节点。';
        });
        node.tips = (node.tips ?? []).filter((t) => !t.includes('勘误线索'));
      }

      if (node.id === 'd20270214-n4' && node.cost_label?.includes('霍巴特→悉尼')) {
        node.cost_label = '凯恩斯→悉尼机票，人均 509.25 元';
      }

      // 墨尔本 SkyBus：两人版 2/17 进城、2/20 去机场
      if (node.id === 'd20270216-n2') {
        mapTips(node, (tip) =>
          tip.includes('2 月 12 日去机场')
            ? tip.replace('2 月 12 日去机场仍用这张来回票', '2 月 21 日去机场仍用这张来回票')
            : tip,
        );
        node.tips = (node.tips ?? []).filter((t) => !t.includes('勘误线索'));
        for (const q of node.cost_quotes ?? []) {
          if (q.note?.includes('2 月 10 日进城') || q.item?.includes('SkyBus')) {
            q.note = (q.note ?? '')
              .replace('2 月 10 日进城，2 月 12 日去机场用同一张来回票', '2 月 17 日进城，2 月 21 日去机场用同一张来回票')
              .replace('2 月 10 日进城，2 月 12 日去机场', '2 月 17 日进城，2 月 21 日去机场');
          }
        }
      }

      // 墨尔本飞霍巴特日：SkyBus 来回票归属
      if (node.id === 'd20270218-n3') {
        if (node.cost_label?.includes('2 月 10 日')) {
          node.cost_label = '已计入 2 月 17 日墨尔本 SkyBus 来回票';
        }
        for (const q of node.cost_quotes ?? []) {
          if (q.item.includes('2 月 10 日') || (q.note ?? '').includes('2 月 10 日')) {
            q.item = q.item.replace('2 月 10 日墨尔本 SkyBus 来回票', '2 月 17 日墨尔本 SkyBus 来回票');
            q.note = (q.note ?? '').replace(/2 月 10 日/g, '2 月 17 日');
          }
        }
      }

      // 霍巴特 SkyBus：2/20 进城、2/28 去机场
      if (node.id === 'd20270218-n5') {
        for (const q of node.cost_quotes ?? []) {
          if (q.note?.includes('2 月 12 日进城') || q.note?.includes('2 月 15 日去机场')) {
            q.note = q.note
              .replace('2 月 12 日进城，2 月 15 日去机场用同一张来回票', '2 月 21 日进城，2 月 25 日去机场用同一张来回票')
              .replace('2 月 12 日进城，2 月 15 日去机场', '2 月 21 日进城，2 月 25 日去机场');
          }
        }
      }

      // 大洋路日：实际周四
      if (node.id === 'd20270217-n1') {
        mapTips(node, (tip) =>
          tip.includes('从周四改到周三')
            ? '当天周四。飞猪页面的班期按 2 月 18 日再核。'
            : tip,
        );
      }

      // 塔斯曼巡航：实际周日
      if (node.id === 'd20270219-n2') {
        mapTips(node, (tip) =>
          tip.includes('从周日改到周五')
            ? '当天周一。分享里的班期按 2 月 22 日再核。'
            : tip,
        );
      }

      // 清掉已直接改正的「勘误线索」提示
      if ((node.tips ?? []).some((t) => t.includes('8:20') || t.includes('18 日的船') || t.includes('2 月 12 日去机场'))) {
        // already rewritten above where needed
      }
      node.tips = (node.tips ?? []).filter((t) => !t.includes('勘误线索'));
    }

    for (const edge of day.edges) {
      if (edge.label?.includes('喀斯喀特改在 2 月 18 日')) {
        edge.label = edge.label.replace('喀斯喀特改在 2 月 18 日', '喀斯喀特改在 2 月 21 日');
      }
    }
  }
}

function patchCairnsStay(days: DayPlan[]): void {
  for (const day of days) {
    for (const node of day.nodes) {
      if (node.name.includes('Aveline') && node.category === 'hotel') {
        const tip =
          'Booking.com 2026-12-17 再查：Aveline Dual-Key 对 2/10–2/14 仍不可订；近邻参考自 2/9 起的多晚起价（如 4 晚约 1233 澳元），不能当作本行程确认价。旧四人列表价继续标未重查。';
        if (!(node.tips ?? []).some((t) => t.includes('Booking.com 2026-12-17'))) {
          node.tips = [...(node.tips ?? []), tip];
        }
      }
    }
  }
}

function annotatePairNotes(days: DayPlan[]): void {
  for (const day of days) {
    if (day.region === '香港') {
      const first = day.nodes[0];
      if (first) {
        const tip =
          '两人备注：香港只订 2/8 一晚；2/9 为离港 / 行李寄存，不生成第二晚住宿成本。社交餐饮预算只作城市备注，不固化确认价。待酒店凭证复核。';
        if (!(first.tips ?? []).some((t) => t.includes('只订 2/8'))) {
          first.tips = [...(first.tips ?? []), tip];
        }
      }
    }
    if (day.date === '2027-02-09' || day.nodes.some((n) => n.id === 'd20270209-n7')) {
      for (const node of day.nodes) {
        if (node.category === 'airport' && node.name.includes('悉尼')) {
          const tip = '澳大利亚过境 / 签证提示待官方页面复核（两人层备注，未改共享航班基线）。';
          if (!(node.tips ?? []).some((t) => t.includes('过境'))) {
            node.tips = [...(node.tips ?? []), tip];
          }
        }
      }
    }
    for (const node of day.nodes) {
      if (node.name.includes('袋鼠谷')) {
        const tip = '存疑待核：该地名更像悉尼南部蓝色海洋路沿线，是否属于凯恩斯段待坐标/凭证核对。未改名、未删除。';
        if (!(node.tips ?? []).some((t) => t.includes('存疑待核'))) {
          node.tips = [...(node.tips ?? []), tip];
        }
      }
    }
  }

  // city dining notes：只挂本城住宿，避免跨城当天的离店酒店被误标
  for (const day of days) {
    if (day.region === '悉尼') {
      for (const hotel of day.nodes.filter((n) => ['d20270214-n6', 'd20270215-n1', 'p2-syd3-hotel'].includes(n.id))) {
        if (!(hotel.tips ?? []).some((t) => t.includes('餐饮候选'))) {
          hotel.tips = [
            ...(hotel.tips ?? []),
            "餐饮候选：基线已有 Bar Totti's / Porteno；两人版另加唐人街、Messina 等可选节点。收藏笔记价格未核实。",
          ];
        }
      }
    }
    if (day.region === '墨尔本') {
      for (const hotel of day.nodes.filter((n) => ['d20270216-n3', 'd20270217-n1', 'p2-phil-hotel'].includes(n.id))) {
        if (!(hotel.tips ?? []).some((t) => t.includes('餐饮候选'))) {
          hotel.tips = [
            ...(hotel.tips ?? []),
            '餐饮候选：基线已有 Palermo / Max on Hardware；两人版另加女皇市场 Borek、上海街小笼馆、Shujinko、Supper Inn 等可选节点。团餐是否含在一日团里未核实；门票是否含取决于所选运营商（见菲利普岛节点候选说明）。不固化社交价格。',
          ];
        }
      }
    }
  }

  fixStalePairTexts(days);
}

/** 墨尔本多一天：巷弄与拱廊 City walk（Whats On Melbourne 官方路线，避开已有的皇家拱廊/图书馆日）。 */
function melbourneCityWalkDay(dayIndex: number, date: string): DayPlan {
  const hotel = place('p2-melcw-hotel', 'Absolute Collins Apartments', 'hotel', { lat: -37.81586, lng: 144.96603 }, {
    region: '墨尔本',
    address: '70 Collins Street',
    coord_source: '澳新行程整理',
    tips: [
      '仍住 Absolute Collins，住到 2 月 21 日（两人版含菲利普岛 + City walk，共 4 晚）。',
      '4 晚报价未按新日期重查；旧 3 晚 1008 澳元报价见 2 月 17 日入住当晚，不能当作本晚确认价。',
    ],
    cost_label: '已计入 2 月 17 日的住宿报价（3 晚旧报价，4 晚未重查）',
    cost_quotes: [
      quote(
        '已计入 2 月 17 日的住宿报价',
        'AUD',
        null,
        null,
        false,
        '旧 Booking 3 晚 1008 澳元记在入住当晚；现为 4 晚，未按 2/17-2/21 重查',
      ),
    ],
  });
  const degraves = place('p2-melcw-degraves', 'Degraves Street', 'attraction', { lat: -37.8173386, lng: 144.9636001 }, {
    region: '墨尔本',
    address: 'Degraves Street, Melbourne',
    coord_source: 'Wikipedia Degraves Street',
    play: 'city',
    tips: [
      'City walk 起点附近：Flinders Street 车站对面的巷弄，咖啡馆与街拍。',
      '路线参考 Whats On Melbourne「Iconic laneways and arcades walk」（约 2.4 公里、约 2 小时）。不重复已排的皇家拱廊主线，改走巷弄与 Block Arcade。',
    ],
  });
  const centre = place('p2-melcw-centre', 'Centre Place', 'attraction', { lat: -37.8166149, lng: 144.9655393 }, {
    region: '墨尔本',
    address: 'Centre Place, Melbourne',
    coord_source: 'OpenStreetMap Nominatim 2026-12-17',
    play: 'city',
    tips: ['紧邻 Degraves 的窄巷，咖啡与街头艺术。来源：Whats On Melbourne 巷弄路线。'],
  });
  const hosier = place('p2-melcw-hosier', 'Hosier Lane', 'attraction', { lat: -37.8163585, lng: 144.9690767 }, {
    region: '墨尔本',
    address: 'Hosier Lane, Melbourne',
    coord_source: 'OpenStreetMap Nominatim 2026-12-17',
    play: 'city',
    tips: ['街头艺术巷。Heart of the city / 巷弄路线常见停点；开放参观，无门票。'],
  });
  const block = place('p2-melcw-block', 'The Block Arcade', 'attraction', { lat: -37.8155831, lng: 144.9643273 }, {
    region: '墨尔本',
    address: '282 Collins Street, Melbourne',
    coord_source: 'OpenStreetMap Nominatim 2026-12-17',
    play: 'city',
    tips: ['1893 年玻璃顶拱廊。与已排的皇家拱廊不同；Whats On Melbourne 巷弄路线第 6 站。'],
  });
  const hardware = place('p2-melcw-hardware', 'Hardware Lane / Hardware Street', 'attraction', { lat: -37.8121863, lng: 144.9605751 }, {
    region: '墨尔本',
    address: 'Hardware Street, Melbourne',
    coord_source: 'OpenStreetMap Nominatim 2026-12-17',
    play: 'city',
    tips: ['欧式露天餐饮巷一带。坐标取自 Nominatim 的 Hardware Street（CBD）；现场按标牌走 Hardware Lane。'],
  });
  const back = place('p2-melcw-back', '回到 Absolute Collins', 'hotel', { lat: -37.81586, lng: 144.96603 }, {
    region: '墨尔本',
    address: '70 Collins Street',
    coord_source: '澳新行程整理',
    tips: ['走回公寓。次日早班飞霍巴特。'],
  });

  const straight = (meters: number) => Math.max(1, Math.round(meters / 80));

  return {
    day_index: dayIndex,
    date,
    weekday: weekdayOf(date),
    label: 'City walk：巷弄与拱廊',
    region: '墨尔本',
    nodes: [hotel, degraves, centre, hosier, block, hardware, back],
    edges: [
      { id: 'e-p2-melcw-1', from: hotel.id, to: degraves.id, type: 'primary', transport_mode: 'walk', duration_minutes: straight(269), distance_meters: 269, label: '步行去 Degraves Street。直线约 0.27 公里、约 3 分钟', route_source: '直线（坐标 Wikipedia / 公寓节点）2026-12-17' },
      { id: 'e-p2-melcw-2', from: degraves.id, to: centre.id, type: 'primary', transport_mode: 'walk', duration_minutes: straight(188), distance_meters: 188, label: '步行到 Centre Place。直线约 0.19 公里、约 2 分钟', route_source: '直线（坐标 Wikipedia / Nominatim）2026-12-17' },
      { id: 'e-p2-melcw-3', from: centre.id, to: hosier.id, type: 'primary', transport_mode: 'walk', duration_minutes: straight(312), distance_meters: 312, label: '步行到 Hosier Lane。直线约 0.31 公里、约 4 分钟', route_source: '直线（Nominatim）2026-12-17' },
      { id: 'e-p2-melcw-4', from: hosier.id, to: block.id, type: 'primary', transport_mode: 'walk', duration_minutes: straight(426), distance_meters: 426, label: '步行到 Block Arcade。直线约 0.43 公里、约 5 分钟', route_source: '直线（Nominatim）2026-12-17' },
      { id: 'e-p2-melcw-5', from: block.id, to: hardware.id, type: 'primary', transport_mode: 'walk', duration_minutes: straight(501), distance_meters: 501, label: '步行到 Hardware 一带。直线约 0.50 公里、约 6 分钟', route_source: '直线（Nominatim）2026-12-17' },
      { id: 'e-p2-melcw-6', from: hardware.id, to: back.id, type: 'primary', transport_mode: 'walk', duration_minutes: straight(630), distance_meters: 630, label: '走回 Absolute Collins。直线约 0.63 公里、约 8 分钟', route_source: '直线（Nominatim / 公寓节点）2026-12-17' },
    ],
  };
}

function reconnectCrossDay(itinerary: Itinerary, sydneyDay: DayPlan, philDay: DayPlan, melCw: DayPlan): void {
  itinerary.cross_day_edges = itinerary.cross_day_edges ?? [];
  itinerary.cross_day_edges.push(
    {
      id: 'xd-p2-syd2-syd3',
      from: 'd20270215-n5',
      to: 'p2-syd3-hotel',
      type: 'primary',
      transport_mode: 'walk',
      duration_minutes: 0,
      distance_meters: 0,
      label: '跨日续住悉尼',
      route_source: 'estimate',
    },
    {
      id: 'xd-p2-syd3-mel',
      from: 'p2-syd3-back',
      to: 'd20270216-s1',
      type: 'primary',
      transport_mode: 'walk',
      duration_minutes: 0,
      distance_meters: 0,
      label: '跨日，次日飞墨尔本',
      route_source: 'estimate',
    },
    {
      id: 'xd-p2-gor-phil',
      from: 'd20270217-n6',
      to: 'p2-phil-hotel',
      type: 'primary',
      transport_mode: 'walk',
      duration_minutes: 0,
      distance_meters: 0,
      label: '跨日续住墨尔本',
      route_source: 'estimate',
    },
    {
      id: 'xd-p2-phil-melcw',
      from: 'p2-phil-back',
      to: 'p2-melcw-hotel',
      type: 'primary',
      transport_mode: 'walk',
      duration_minutes: 0,
      distance_meters: 0,
      label: '跨日续住墨尔本，次日 City walk',
      route_source: 'estimate',
    },
    {
      id: 'xd-p2-melcw-hba',
      from: 'p2-melcw-back',
      to: 'd20270218-n1',
      type: 'primary',
      transport_mode: 'walk',
      duration_minutes: 0,
      distance_meters: 0,
      label: '跨日，次日飞霍巴特',
      route_source: 'estimate',
    },
  );
  void sydneyDay;
  void philDay;
  void melCw;
}

/** 在克隆基线上插入两人专属澳洲天，并顺延后续日期。 */
export function applyPairAustralia(itinerary: Itinerary): void {
  const days = itinerary.days;
  const syd2 = days.findIndex((day) => day.date === '2027-02-15' && day.region === '悉尼');
  if (syd2 < 0) {
    throw new Error('applyPairAustralia: 找不到 2027-02-15 悉尼日');
  }

  const syd3Date = '2027-02-16';
  shiftDayDates(days, syd2 + 1, 1);
  const syd3 = sydneyDay3(0, syd3Date);
  days.splice(syd2 + 1, 0, syd3);

  const gor = days.findIndex(
    (day) => day.region === '墨尔本' && (day.label.includes('奔驰') || day.label.includes('十二使徒') || day.nodes.some((n) => n.name.includes('十二使徒'))),
  );
  if (gor < 0) {
    throw new Error('applyPairAustralia: 找不到墨尔本大洋路日');
  }
  const philDate = addDays(days[gor].date, 1);
  shiftDayDates(days, gor + 1, 1);
  const phil = philipIslandDay(0, philDate);
  days.splice(gor + 1, 0, phil);

  const philIdx = days.findIndex((day) => day.nodes.some((n) => n.id === 'p2-phil-hotel'));
  if (philIdx < 0) {
    throw new Error('applyPairAustralia: 找不到菲利普岛日');
  }
  const melCwDate = addDays(days[philIdx].date, 1);
  shiftDayDates(days, philIdx + 1, 1);
  const melCw = melbourneCityWalkDay(0, melCwDate);
  days.splice(philIdx + 1, 0, melCw);

  patchSydneyStay(days);
  patchMelbourneStay(days);
  patchCairnsStay(days);
  annotateShiftedFlights(days);
  annotatePairNotes(days);
  reconnectCrossDay(itinerary, syd3, phil, melCw);
  reindex(days);
}
