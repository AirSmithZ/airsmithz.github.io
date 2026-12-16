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
    '仍住 Luxury Stay。两人版多住第三晚，退房改到 2 月 17 日。Booking.com 2026-12-16 对 2/14–2/17 显示不可订，第三晚不另写确认报价。',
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
          '仍住 Absolute Collins。两人版墨尔本多一天菲利普岛团，退房改到 2 月 20 日。',
          '今日抱团一日团，不按自驾写路线。运营商暂未确认；接送暂定酒店，市区内一般可接送。是否含门票待定。',
        ],
        dwell_basis: 'skip',
        dwell_note: '不估停留：住处，不是一处游览',
      }),
      place('p2-phil-meet', '酒店接送（Absolute Collins）', 'transit', MEL_HOTEL, {
        region: '墨尔本',
        address: 'Absolute Collins Apartments（暂定酒店接送；市区内一般可接送）',
        tips: [
          '运营商暂未确认；集合/上下车暂定酒店接送，墨尔本市区内一般可接送。',
          '发车时刻、是否含门票、取消政策以运营商为准，当前不编造。',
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
          quote('Maru 普通入园票', 'AUD', null, null, false, '未核实；与 Quokka 体验分开'),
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
          '普通观景与升级观景档位分开；票价未核实。旺季夜间返程预留缓冲。',
        ],
        cost_quotes: [
          quote('企鹅归巢普通观景', 'AUD', null, null, false, '未核实'),
          quote('企鹅归巢升级观景', 'AUD', null, null, false, '未核实；可选升级'),
        ],
      }),
      place('p2-phil-back', '回到 Absolute Collins', 'hotel', MEL_HOTEL, {
        region: '墨尔本',
        coord_source: '澳新行程整理',
        tips: [
          '团车返程按酒店接送送回 Absolute Collins。到达时刻待运营商确认。',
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
          '先入住放行李，住到 2 月 17 日（两人版 3 晚）。Booking.com 2026-12-16：Luxury Stay in Sydney CBD 对 2/14–2/17 显示不可订；近邻日期参考 2/15–2/17 两晚起价约 1130.45 澳元。不把旧列表价改写成确认价。',
          ...(node.tips ?? []).filter((tip) => !tip.includes('住到')),
        ];
      }
      if (node.id === 'd20270215-n1') {
        node.tips = [
          '仍住 Luxury Stay，住到 2 月 17 日。',
          ...(node.tips ?? []).filter((tip) => !tip.startsWith('仍住')),
        ];
      }
      if (node.id === 'd20270216-s1') {
        // after shift this node is on Melbourne travel day; tip still says 退房 for sydney
        node.tips = [
          ...(node.tips ?? []).map((tip) =>
            tip.startsWith('退房') && !tip.includes('待出票凭证复核')
              ? tip.replace('退房。', '退房。机票钟点未改写；日期已随两人版顺延，航班记录待出票凭证复核。')
              : tip,
          ),
        ];
      }
    }
  }
}

function patchMelbourneStay(days: DayPlan[]): void {
  for (const day of days) {
    for (const node of day.nodes) {
      if (node.id === 'd20270216-n3') {
        node.tips = [
          '入住，住到 2 月 20 日（两人版含菲利普岛日，共 3 晚）。Booking.com 2026-12-16：Absolute Collins 对 2/17–2/20 显示不可订；近邻 2/15–2/18 三晚起价约 968.36 澳元。不写确认价。',
          ...(node.tips ?? []).filter((tip) => !tip.includes('住到')),
        ];
      }
      if (node.id === 'd20270217-n1' || node.id === 'd20270217-n6') {
        const tips = node.tips ?? [];
        if (!tips.some((tip) => tip.includes('住到 2 月 20'))) {
          node.tips = ['仍住 Absolute Collins，住到 2 月 20 日。', ...tips];
        }
      }
      if (node.id === 'd20270218-n1') {
        node.tips = [
          ...(node.tips ?? []).map((tip) =>
            tip.startsWith('退房') && !tip.includes('待出票凭证复核')
              ? tip.replace('退房。', '退房。机票钟点未改写；日期已随两人版顺延，航班记录待出票凭证复核。')
              : tip,
          ),
        ];
      }
    }
  }
}

function annotateShiftedFlights(days: DayPlan[]): void {
  for (const day of days) {
    for (const node of day.nodes) {
      if (node.id === 'd20270216-s3') {
        node.tips = [
          ...(node.tips ?? []),
          'Kayak 2026-12-16 性价比参考（SYD→MEL 图拉马林）：捷星 JQ501 06:00–07:35 直飞，单人约 59 美元（页面 1 位乘客）。现行程仍写 JQ511 09:35–11:10；是否改早班待定。未出票。',
        ];
      }
      if (node.id === 'd20270218-n4') {
        node.tips = [
          ...(node.tips ?? []),
          'Kayak 2026-12-16 复核同班：JQ701 06:50–08:05，单人约 77 美元（页面 1 位乘客）。与现行程一致。未出票。',
        ];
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
      if ((node.tips ?? []).some((t) => t.includes('8:20') || t.includes('18 日的船') || t.includes('2 月 12 日去机场'))) {
        const tip = '基线日期文字待航班/订单凭证复核（勘误线索）；本轮未改共享基线钟点。';
        if (!(node.tips ?? []).some((t) => t.includes('勘误线索'))) {
          node.tips = [...(node.tips ?? []), tip];
        }
      }
    }
    if (day.region === '悉尼' && day.nodes.some((n) => n.id.startsWith('p2-syd3') || n.id.startsWith('d20270214') || n.id.startsWith('d20270215'))) {
      // city dining note once on hotel nodes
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
            '餐饮候选：基线已有 Palermo / Max on Hardware；两人版另加女皇市场 Borek、上海街小笼馆、Shujinko、Supper Inn 等可选节点。菲利普岛日团餐是否含餐待运营商。不固化社交价格。',
          ];
        }
      }
    }
  }
}

function reconnectCrossDay(itinerary: Itinerary, sydneyDay: DayPlan, philDay: DayPlan): void {
  const edges = itinerary.cross_day_edges ?? [];
  itinerary.cross_day_edges = edges.filter(
    (edge) =>
      !(edge.from === 'd20270215-n5' && edge.to === 'd20270216-s1') &&
      !(edge.from === 'd20270217-n6' && edge.to === 'd20270218-n1'),
  );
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
      id: 'xd-p2-phil-hba',
      from: 'p2-phil-back',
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

  patchSydneyStay(days);
  patchMelbourneStay(days);
  annotateShiftedFlights(days);
  annotatePairNotes(days);
  reconnectCrossDay(itinerary, syd3, phil);
  reindex(days);
}
