import type { CostQuote, DayPlan, Itinerary, QuoteCurrency, TripEdge, TripNode } from './types';
import { DIGEST_STOPS, type DigestStop } from './digest';
import roads from './data/pairNzRoads.json';

const roadOf = roads as unknown as Record<string, [number, number][]>;

/**
 * 两人这一版换新西兰，并把霍巴特续住补到 2 月 28 日退房。
 * 澳洲段先经 pairAustralia 插入悉尼第三天与菲利普岛日并顺延；香港与顺延后的霍巴特前几天仍来自 anzTrip.json 克隆。
 * 四人那份不经过这里。
 * 公里和分钟来自 2026-12-05 的 OSRM，钟点来自 out/新西兰/无自驾方案.md。
 * 有标价的活动用原方案人均，两人是人均乘 2。没有标价的不写数字。
 */


const WATERFRONT = { lat: -42.88437, lng: 147.33112 };

const HOBART_STAY_NOTE =
  '两人续住到 2 月 25 日退房，共 4 晚（入住日随两人版顺延后为 2 月 21 日）。旧报价官网直订 book-directonline.com 2026-12-16：2 成人 1 间 Studio Room，促销价 2152 澳元（原为 8 晚、2/20–2/28），含税费，未下单。现晚数与日期已变，2152 澳元不能当作 4 晚确认价；未按 2/21–2/25 重查。停车另计，每晚 20 澳元（旧页）。';

function waterfront(id: string, name: string, tips: string[], quotes: CostQuote[] = [], costLabel?: string): TripNode {
  const node: TripNode = {
    id,
    name,
    category: 'hotel',
    lat: WATERFRONT.lat,
    lng: WATERFRONT.lng,
    is_optional: false,
    tips,
    cost_quotes: quotes,
    coord_confidence: 'high',
    coord_source: '澳新行程整理',
    region: '霍巴特',
    address: '3 Brooke St',
    photos: [
      {
        src: 'nodes/hobart-waterfront.webp',
        alt: 'Hobart Waterfront Apartments',
        credit: '参考图来自 Booking',
      },
    ],
    dwell_basis: 'skip',
    dwell_note: '不估停留：住处，不是一处游览',
  };
  if (costLabel) node.cost_label = costLabel;
  return node;
}

/** 两人版：18–20 日仍住这一家，但旧的四人三晚人民币价换成 8 晚报价，只记在入住那一晚。 */
function applyPairHobartStay(days: DayPlan[]): void {
  for (const item of days) {
    for (const node of item.nodes) {
      if (node.id === 'd20270218-n6') {
        node.tips = [
          '入住，住到 2 月 25 日。' + HOBART_STAY_NOTE,
          '21 日入住（两人版含墨尔本 City walk 后顺延）。Kayak 2026-12-17：墨尔本→霍巴特捷星 JQ701 06:50–08:05 直飞，单人约 99 美元（页面 1 位乘客）。入住从 14:00 开始，可以先寄存行李。未出票。',
        ];
        node.cost_label = '霍巴特公寓：旧 8 晚 2152 澳元报价（现 4 晚未重查）';
        node.cost_quotes = [
          quote(
            '霍巴特公寓（旧 8 晚报价，现 4 晚未重查）',
            'AUD',
            1076,
            2152,
            false,
            HOBART_STAY_NOTE + ' 不计入已确认总额，直至按 4 晚重查。',
          ),
        ];
      }
      if (node.id === 'd20270219-n1' || node.id === 'd20270220-n1') {
        node.tips = ['仍住 Hobart Waterfront Apartments，住到 2 月 25 日。', ...(node.tips ?? []).filter((tip) => !tip.startsWith('仍住'))];
        node.cost_label = '已计入入住当晚的住宿报价（旧 8 晚价，4 晚未重查）';
        node.cost_quotes = [
          quote('已计入入住当晚的住宿报价', 'AUD', null, null, false, '旧 8 晚 2152 澳元不能当作 4 晚确认价；这里不重复计入'),
        ];
      }
    }
  }
}

function hobartStayDays(startIndex: number): DayPlan[] {
  // 用户 2026-12-17：删除原 2/23–2/26 活动天（惠灵顿山 / Battery Point / MONA / 市区轻松走）。
  // 墨尔本多一天后霍巴特段为 2/21–2/24，无周六 → 萨拉曼卡集市不排进行程。
  const stayTips = [
    '仍住 Hobart Waterfront Apartments，住到 2 月 25 日。',
    '本段霍巴特没有周六，萨拉曼卡集市（仅周六）不在停留期内，未排进行程。',
    '大卫公园可走；Van Diemen\'s 资料写周六 12:00–21:00，周三是否营业出发前再核，不编造营业时间。',
    '飞新西兰是 2 月 25 日，旅客申报在出发前 24 小时内填，也就是 2 月 24 日，地址 Pinewood Queenstown。',
    '这一晚对应旧 8 晚报价记账日已失效；4 晚未重查。',
  ];
  const stay = waterfront(
    'p0224-stay',
    'Hobart Waterfront Apartments',
    stayTips,
    [quote('已计入入住当晚的住宿报价', 'AUD', null, null, false, '旧 8 晚 2152 澳元不能当作 4 晚确认价；这里不重复计入')],
    '已计入入住当晚的住宿报价（旧 8 晚价，4 晚未重查）',
  );
  const park = place('d20270220-n3', '大卫公园', 'attraction', { lat: -42.88637, lng: 147.32865 }, {
    region: '霍巴特',
    address: "St David's Park, Hobart",
    coord_source: '澳新行程整理',
    tips: [
      '原与萨拉曼卡集市同段；集市因无周六已去掉，公园仍可散步。',
      '从公寓步行约几分钟。',
    ],
  });
  const creamery = place('d20270220-n4', "Van Diemen's Land Creamery", 'restaurant', { lat: -42.88221, lng: 147.3332 }, {
    region: '霍巴特',
    address: 'Constitution Dock, Hobart',
    coord_source: '澳新行程整理',
    is_optional: true,
    tips: [
      '宪法码头浮动冰淇淋船。资料写周六 12:00–21:00（vdlcreamery / Discover Tasmania 笔记）；今天是周三，是否开门出发前再核，不假设营业。',
      '可选。',
    ],
  });

  return [
    {
      day_index: startIndex,
      date: '2027-02-24',
      weekday: '周三',
      label: '大卫公园；本段无周六萨拉曼卡集市',
      region: '霍巴特',
      nodes: [stay, park, creamery],
      edges: [
        {
          id: 'e-p0224-park',
          from: stay.id,
          to: park.id,
          type: 'primary',
          transport_mode: 'walk',
          duration_minutes: 3,
          distance_meters: 250,
          label: '步行到大卫公园。直线约 0.25 公里、约 3 分钟',
          route_source: '直线估算 2026-12-17',
        },
        {
          id: 'e-p0224-creamery',
          from: park.id,
          to: creamery.id,
          type: 'alternative',
          transport_mode: 'walk',
          duration_minutes: 7,
          distance_meters: 590,
          label: '可选：步行到宪法码头冰淇淋船。直线约 0.59 公里、约 7 分钟',
          route_source: 'estimate',
        },
      ],
    },
  ];
}

function stayHop(id: string, from: string, to: string): TripEdge {
  return {
    id,
    from,
    to,
    type: 'primary',
    transport_mode: 'walk',
    duration_minutes: 0,
    distance_meters: 0,
    label: '续住，不换住处',
    route_source: 'estimate',
  };
}

const PINE = { lat: -45.02619, lng: 168.65742 };
const APEX = { lat: -45.024239, lng: 168.736879 };
const ZQN = { lat: -45.0193, lng: 168.74344 };
const HBA = { lat: -42.83659, lng: 147.50744 };
const HANGAR = { lat: -45.02514, lng: 168.73782 };
const MILFORD_AIR = { lat: -44.67349, lng: 167.92393 };
const CRUISE = { lat: -44.61902, lng: 167.86876 };
const SHARK = { lat: -45.03308, lng: 168.65979 };
const KIWI = { lat: -45.02822, lng: 168.65687 };
const CABLE = { lat: -45.02831, lng: 168.65612 };
const LUGE = { lat: -45.02641, lng: 168.6496 };
const PARK = { lat: -45.03633, lng: 168.66171 };
const SKYDIVE = { lat: -44.72533, lng: 169.24734 };
const TREE = { lat: -44.69492, lng: 169.13514 };
const SEQUOIA = { lat: -44.69636, lng: 169.13514 };
const GUNS = { lat: -44.79013, lng: 169.0824 };
const CROWN = { lat: -44.99254, lng: 168.93857 };
const ARROW = { lat: -44.93851, lng: 168.83212 };
const GIBB = { lat: -45.03902, lng: 168.97816 };
const TWELVE_MILE = { lat: -45.0679958, lng: 168.5426138 };
const BOBS_COVE = { lat: -45.0699913, lng: 168.5088895 };
const BENNETTS = { lat: -45.0288448, lng: 168.4385695 };
const GLENORCHY_WHARF = { lat: -44.8515213, lng: 168.381522 };
const PARADISE = { lat: -44.8226064, lng: 168.398584 };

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
    region: '皇后镇',
    coord_confidence: 'high',
    coord_source: '无自驾方案',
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
): TripEdge {
  return {
    id,
    from,
    to,
    type: 'primary',
    transport_mode: mode,
    duration_minutes: minutes,
    distance_meters: meters,
    label,
    route_source: roadOf[id] || meters != null ? 'OSRM 2026-12-05' : '无自驾方案',
    geometry: roadOf[id],
  };
}

function day(
  index: number,
  date: string,
  weekday: string,
  label: string,
  nodes: TripNode[],
  edges: TripEdge[],
): DayPlan {
  return { day_index: index, date, weekday, label, region: '皇后镇', nodes, edges };
}


/**
 * 用户 2026-12-17：27、28 号晚上都加上与 3 月 1 日相同的吉布斯顿看银河。
 * 地点、坐标、地址、往返松木沿用 3 月 1 日；松木 ↔ 吉布斯顿复用 3 月 1 日 e0303-8（吉布斯顿→松木）的 OSRM 路网，去程取反向。
 * 3 月 1 日的月出、南天亮带时刻是按 3 月 1 日算的，这里不沿用，改写当晚按 PyEphem 4.2.1 对 91 Gibbston Back Road 的计算结果。
 */
function gibbstonNight(
  day: DayPlan,
  prefix: string,
  fromId: string,
  opts: { start: string; end: string; duration: number; dwell: string; backNote: string; tips: string[] },
): void {
  const backRoad = roadOf['e0303-8'];
  const outRoad = backRoad ? [...backRoad].reverse() : undefined;
  day.nodes.push(
    place(`${prefix}-gibb`, '吉布斯顿看银河', 'attraction', GIBB, {
      play: 'stars',
      start_time: opts.start,
      end_time: opts.end,
      address: '91 Gibbston Back Road',
      duration_minutes: opts.duration,
      dwell_basis: 'stated',
      dwell_note: opts.dwell,
      tips: opts.tips,
      cost_quotes: [quote('免费', 'CNY', 0, 0, true)],
    }),
    place(`${prefix}-gibb-back`, '开回松木', 'hotel', PINE, { address: '48 Hamilton Road', tips: [opts.backNote] }),
  );
  day.edges.push(
    {
      ...hop(`${prefix}-gibb-out`, fromId, `${prefix}-gibb`, 'taxi', 38, '开车去吉布斯顿。与 3 月 1 日回程同一路段，OSRM：33.4 公里、38 分钟',
        33400),
      geometry: outRoad,
      route_source: outRoad ? 'OSRM 2026-12-05（复用 3 月 1 日 e0303-8 反向）' : '无自驾方案',
    },
    {
      ...hop(`${prefix}-gibb-in`, `${prefix}-gibb`, `${prefix}-gibb-back`, 'taxi', 38, '开车回松木。OSRM：33.4 公里、38 分钟', 33400),
      geometry: backRoad,
      route_source: backRoad ? 'OSRM 2026-12-05（复用 3 月 1 日 e0303-8）' : '无自驾方案',
    },
  );
}

function pairDays(startIndex: number): DayPlan[] {
  const pine = (id: string, name: string, tips: string[] = []): TripNode =>
    place(id, name, 'hotel', PINE, {
      tips,
      address: '48 Hamilton Road',
    });

  const arrive = day(startIndex, '2027-02-25', '周四', '12:25 霍巴特起飞，21:15 到皇后镇（NZ 经奥克兰）', [
    place('p0228-hba', '霍巴特机场', 'airport', HBA, {
      region: '霍巴特',
      start_time: '12:25',
      coord_source: '原方案',
      tips: [
        'Kayak 2026-12-17 性价比首选（Best）：新西兰航空 12:25 霍巴特→奥克兰，转 19:20→21:15 皇后镇；单人约 340 美元（页面 1 位乘客，Economy Cabin）。含 1 件手提；托运行李另计。未出票。时刻对照公开表为 NZ196 + NZ627。',
        '同日更便宜有经墨尔本过夜班（约 299 美元），衔接差，不作首选。',
        '奥克兰过境 / 签证与托运行李规则下单前再核。',
      ],
      cost_quotes: [
        quote(
          '霍巴特→皇后镇，NZ196 转 NZ627',
          'AUD',
          null,
          null,
          false,
          'Kayak 2026-12-17 Best：约 USD 340/人（页面 1 位乘客）；两人合计未锁定。未出票，不计入已确认总额',
        ),
      ],
    }),
    place('p0228-akl', '奥克兰机场', 'airport', { lat: -37.0082, lng: 174.785 }, {
      region: '奥克兰',
      start_time: '17:50',
      coord_source: 'Kayak 2026-12-16',
      tips: ['停约 1 小时 30 分。NZ627 19:20 飞皇后镇。过境 / 行李直挂以下单页为准。'],
    }),
    place('p0228-airport', '皇后镇机场', 'airport', ZQN, {
      start_time: '21:15',
      tips: ['21:15 到。当晚住松木，不排景点。'],
    }),
    pine('p0228-pine', 'Pinewood Queenstown', [
      '住到 3 月 3 日早上退房（当晚起飞）。两人版多一天 City walk，松木约 6 晚；这几晚没有标价，不计入开销。',
      '已加一天滨湖 City walk，不压缩米尔福德与瓦纳卡环线。',
    ]),
  ], [
    { ...hop('e0228-hba', 'p0228-hba', 'p0228-akl', 'flight', 205, '飞机，新西兰航空 NZ196，12:25–17:50，约 3 小时 25 分'), route_source: 'Kayak 2026-12-17；未出票' },
    { ...hop('e0228-akl', 'p0228-akl', 'p0228-airport', 'flight', 115, '飞机，新西兰航空 NZ627，19:20–21:15，约 1 小时 55 分'), route_source: 'Kayak 2026-12-17；未出票' },
    hop('e0228-1', 'p0228-airport', 'p0228-pine', 'taxi', 14, '到松木。OSRM：9.6 公里、14 分钟。车费没有标价', 9600),
  ]);

  const milford = day(startIndex + 1, '2027-02-26', '周五', '飞米尔福德，酒店接。当天取消就改成逛镇', [
    pine('p0301-pine', 'Pinewood Queenstown'),
    place('p0301-milford', '米尔福德，酒店接', 'attraction', HANGAR, {
      play: 'flight',
      start_time: '10:00',
      tips: [
        '酒店接，不自己开去机库。沙蝇、防滑鞋、防水外套。',
        '当天若取消，这一天改成逛镇，飞机改到次日（逛镇日）。',
      ],
      cost_quotes: [quote('米尔福德固定翼往返', 'CNY', 2745, 5490, true, '原方案人均 2745 元。含船，不含午餐')],
    }),
    place('p0301-air', '米尔福德峡湾机场', 'airport', MILFORD_AIR, {
      cost_quotes: [quote('含在米尔福德团费里', 'CNY', null, null, false)],
    }),
    place('p0301-boat', '峡湾游船', 'transit', CRUISE, {
      cost_quotes: [quote('含在米尔福德团费里', 'CNY', null, null, false)],
    }),
    pine('p0301-back', '回到松木', ['当晚仍住松木。']),
  ], [
    hop('e0301-m1', 'p0301-pine', 'p0301-milford', 'bus', 0, '酒店接。钟点在确认函上，不写时长'),
    hop('e0301-m2', 'p0301-milford', 'p0301-air', 'flight', 0, '固定翼去米尔福德。时长在确认函上'),
    hop('e0301-m3', 'p0301-air', 'p0301-boat', 'ferry', 0, '游船，含在团费里'),
    hop('e0301-m4', 'p0301-boat', 'p0301-back', 'flight', 0, '飞回皇后镇，酒店送回松木'),
  ]);

  const town = day(startIndex + 2, '2027-02-27', '周六', '逛镇，下午取车。米尔福德若改期，这一天改飞', [
    pine('p0302-pine', 'Pinewood Queenstown', ['镇里这几项走路。2 月 26 日若取消，这一天改飞米尔福德，落地后再取车。']),
    place('p0302-shark', '鲨鱼快艇', 'attraction', SHARK, {
      play: 'speedboat',
      tips: ['Hydro Attack。一人一条，水上 15 分钟。'],
      cost_quotes: [quote('鲨鱼快艇', 'CNY', 715, 1430, true, '原方案人均 715 元')],
    }),
    place('p0302-kiwi', '几维鸟园', 'attraction', KIWI, {
      play: 'animal',
      tips: ['Brecon Street。原方案写着票价没写。'],
      cost_quotes: [quote('票价没写，未计入', 'CNY', null, null, false)],
    }),
    place('p0302-cable', '天际线缆车', 'attraction', CABLE, {
      play: 'cable',
      tips: ['往返缆车加 3 圈滑板是一档。夜场只能改现有场次，不叠加第二场。'],
      cost_quotes: [quote('天际线缆车加 3 圈滑板', 'CNY', 350, 700, true, '原方案人均 350 元')],
    }),
    place('p0302-luge', '天际线滑板', 'attraction', LUGE, {
      play: 'luge',
      tips: ['3 圈，含在缆车那一档里。'],
      cost_quotes: [quote('已计入天际线缆车加 3 圈滑板', 'CNY', null, null, false)],
    }),
    place('p0302-park', '皇后镇公园', 'attraction', PARK, {
      play: 'city',
      cost_quotes: [quote('免费', 'CNY', 0, 0, true)],
    }),
    place('p0302-apex', 'Apex 皇后镇机场', 'transit', APEX, {
      address: '32 Lucas Place',
      tips: [
        '前一日米尔福德若飞成，这天下午 17:29 前取车。柜台内取，或超时用密码锁盒。',
        '这次租车天数没有标价。中国驾照带原件和英文翻译。松木车位有限，先让他们留一个。',
        'Glenorchy 以北可能是碎石路：进入 Paradise 前必须核对租车合同是否允许非铺装道路。',
      ],
    }),
    pine('p0302-back', '开回松木'),
  ], [
    hop('e0302-1', 'p0302-pine', 'p0302-shark', 'walk', 9, '步行，9 分钟，直线 0.79 公里', 790),
    hop('e0302-2', 'p0302-shark', 'p0302-kiwi', 'walk', 7, '步行，7 分钟，直线 0.59 公里', 590),
    hop('e0302-3', 'p0302-kiwi', 'p0302-cable', 'walk', 1, '步行，1 分钟', 60),
    hop('e0302-4', 'p0302-cable', 'p0302-luge', 'walk', 0, '缆车上山，含在缆车票里'),
    hop('e0302-5', 'p0302-luge', 'p0302-park', 'walk', 12, '先回山脚，再步行 12 分钟', 990),
    hop('e0302-6', 'p0302-park', 'p0302-apex', 'taxi', 12, '打车去取车。OSRM：松木一带到 Apex 8.4 公里、12 分钟。车费没有标价', 8400),
    hop('e0302-7', 'p0302-apex', 'p0302-back', 'taxi', 11, '开车回松木。OSRM：8.4 公里、11 分钟', 8400),
  ]);

  
  const citywalk = day(startIndex + 3, '2027-02-28', '周日', 'City walk：滨湖码头到花园半岛', [
    pine('p2-qtcw-pine', 'Pinewood Queenstown', ['空闲日滨湖散步，不排收费项目。']),
    place('p2-qtcw-bay', 'Queenstown Bay Beach', 'attraction', { lat: -45.0329753, lng: 168.6583059 }, {
      play: 'city',
      address: 'Marine Parade / Beach Street, Queenstown',
      coord_source: 'OpenStreetMap Nominatim 2026-12-17',
      tips: [
        '滨湖 City walk 起点。来源：citybyday Queenstown Waterfront Walk；另参考 Freewalks / Queenstown Pocket 花园环线。',
        '从松木步行到湾区，沿湖看 Remarkables，不买票也能走公共岸线。',
      ],
    }),
    place('p2-qtcw-steamer', 'Steamer Wharf / Earnslaw 码头一带', 'attraction', { lat: -45.0332545, lng: 168.6577993 }, {
      play: 'city',
      address: 'Steamer Wharf, Beach Street, Queenstown',
      coord_source: 'OpenStreetMap Nominatim 2026-12-17',
      tips: [
        'TSS Earnslaw 等游船出发一带；本空闲日不强制登船。游船时长与票价出发前再核。',
        '继续沿公共步道走向花园半岛。',
      ],
    }),
    place('p2-qtcw-gardens', 'Queenstown Gardens 半岛环线', 'attraction', { lat: -45.0363315, lng: 168.6617071 }, {
      play: 'city',
      address: 'Queenstown Gardens, Queenstown',
      coord_source: 'OpenStreetMap Nominatim 2026-12-17',
      tips: [
        '花园半岛环线：Freewalks 约 2.5 公里、45 分钟至 1 小时；Queenstown Pocket 约 2 公里、40 分钟。免费。',
        '与收费项目（鲨鱼快艇、缆车等）分开的空闲日。',
      ],
      cost_quotes: [quote('免费', 'CNY', 0, 0, true)],
    }),
    pine('p2-qtcw-back', '走回松木', ['沿原路或市区街巷走回。']),
  ], [
    { ...hop('e-p2-qtcw-1', 'p2-qtcw-pine', 'p2-qtcw-bay', 'walk', 14, '步行到湾区沙滩。OSRM 约 1.1 公里、约 14 分钟（按步行折算）', 1082), route_source: 'OSRM 2026-12-17' },
    { ...hop('e-p2-qtcw-2', 'p2-qtcw-bay', 'p2-qtcw-steamer', 'walk', 1, '沿岸到 Steamer Wharf。OSRM 约 50 米', 51), route_source: 'OSRM 2026-12-17' },
    { ...hop('e-p2-qtcw-3', 'p2-qtcw-steamer', 'p2-qtcw-gardens', 'walk', 17, '步行到 Queenstown Gardens。OSRM 约 1.4 公里、约 17 分钟（按步行折算）', 1377), route_source: 'OSRM 2026-12-17' },
    { ...hop('e-p2-qtcw-4', 'p2-qtcw-gardens', 'p2-qtcw-back', 'walk', 24, '走回松木。OSRM 约 1.9 公里、约 24 分钟（按步行折算）', 1919), route_source: 'OSRM 2026-12-17' },
  ]);
  const drive = day(startIndex + 4, '2027-03-01', '周一', '开车：跳伞、两棵树、14:00 靶场、吉布斯顿看银河', [
    pine('p0303-pine', 'Pinewood Queenstown', ['07:20 出发。车上不放行李。']),
    place('p0303-sky', '瓦纳卡跳伞', 'attraction', SKYDIVE, {
      play: 'skydive',
      start_time: '09:30',
      address: '14 Mustang Lane',
      duration_minutes: 180,
      dwell_basis: 'stated',
      dwell_note: '整场大约 3 小时',
      tips: ['9:00 前到，9:30 开场。出发前 30 分钟打电话看天气，+64 3 442 8869。天气取消就改去看树，14:00 的靶场不动。'],
      cost_quotes: [quote('瓦纳卡跳伞 9000 英尺', 'CNY', 1436, 2872, true, '原方案人均 1436 元')],
    }),
    place('p0303-tree', '瓦纳卡孤独的树', 'attraction', TREE, {
      play: 'nature',
      start_time: '12:41',
      tips: ['湖边那棵柳树。免费。'],
      cost_quotes: [quote('免费', 'CNY', 0, 0, true)],
    }),
    place('p0303-sequoia', '瓦纳卡巨杉', 'attraction', SEQUOIA, {
      play: 'nature',
      tips: ['车站公园里。方案写离柳树大约 160 米，一起看，免费。'],
      cost_quotes: [quote('免费', 'CNY', 0, 0, true)],
    }),
    place('p0303-guns', 'Real Guns', 'attraction', GUNS, {
      play: 'shoot',
      start_time: '14:00',
      end_time: '16:00',
      address: '1081 Cardrona Valley Road',
      duration_minutes: 120,
      dwell_basis: 'stated',
      dwell_note: '14:00–16:00',
      tips: ['13:45 前到。还未下单；按两人版更新后的行程日 2027-03-01，场次 14:00。自己开车，不买班车。护照要带。进农场限速 30 公里。巴雷特现场另买，没有单价。'],
      cost_quotes: [quote('Real Guns 基础射击', 'NZD', 169, 338, true, '原方案人均 169 纽元。不折成人民币')],
    }),
    place('p0303-crown', '皇冠山脉鞍部', 'attraction', CROWN, {
      play: 'nature',
      tips: ['停 15 分钟。这段路网时间不含这一停。'],
      cost_quotes: [quote('免费', 'CNY', 0, 0, true)],
    }),
    place('p0303-arrow', '箭镇', 'attraction', ARROW, {
      play: 'city',
      start_time: '17:20',
      tips: ['可以吃饭。不吃就从靶场直开吉布斯顿，50.8 公里、58 分钟。'],
      cost_quotes: [quote('免费', 'CNY', 0, 0, true)],
    }),
    place('p0303-gibb', '吉布斯顿看银河', 'attraction', GIBB, {
      play: 'stars',
      start_time: '22:20',
      end_time: '00:00',
      address: '91 Gibbston Back Road',
      duration_minutes: 100,
      dwell_basis: 'stated',
      dwell_note: '22:20–00:00',
      tips: [
        '这趟能开车到的最好一晚。南天亮带 22:20 到 00:00，大约 1 小时 40 分。00:00 月亮还在地平线下大约 5°，再留会发白。月出 00:40。银心这晚没有无月窗口。',
        '停在路边，人留在公路上。朝南的山大约 20°，亮带在天顶附近。',
      ],
      cost_quotes: [quote('免费', 'CNY', 0, 0, true)],
    }),
    pine('p0303-back', '开回松木', ['00:00 离开，大约 00:40 到。']),
  ], [
    hop('e0303-1', 'p0303-pine', 'p0303-sky', 'taxi', 84, '开车。OSRM：73.9 公里、84 分钟。另留 15 分钟给山路', 73900),
    hop('e0303-2', 'p0303-sky', 'p0303-tree', 'taxi', 11, '开车。OSRM：10.4 公里、11 分钟', 10400),
    hop('e0303-3', 'p0303-tree', 'p0303-sequoia', 'walk', 2, '步行大约 160 米。方案里的距离，不是路网'),
    hop('e0303-4', 'p0303-sequoia', 'p0303-guns', 'taxi', 15, '开车。OSRM：13.9 公里、15 分钟', 13900),
    hop('e0303-5', 'p0303-guns', 'p0303-crown', 'taxi', 29, '开车。OSRM：26.7 公里、29 分钟', 26700),
    hop('e0303-6', 'p0303-crown', 'p0303-arrow', 'taxi', 27, '开车。OSRM：16.9 公里、27 分钟', 16900),
    hop('e0303-7', 'p0303-arrow', 'p0303-gibb', 'taxi', 19, '开车。OSRM：19.0 公里、19 分钟', 19000),
    hop('e0303-8', 'p0303-gibb', 'p0303-back', 'taxi', 38, '开车回松木。OSRM：33.4 公里、38 分钟', 33400),
  ]);

  const glenorchy = day(startIndex + 5, '2027-03-02', '周二', 'Glenorchy + Paradise 环线。傍晚还车', [
    pine('p0304-pine', 'Pinewood Queenstown', [
      '替换原但尼丁蓝企鹅日。Queenstown → Twelve Mile Delta → Bob\'s Cove → Bennetts Bluff → Glenorchy → Paradise（可选）。',
      'Glenorchy 无加油站；以北手机信号有限，提前下载离线地图。雨后泥泞、涉水需现场判断。',
      '弹性休整日本轮不加，列为待选。',
    ]),
    place('p0304-twelve', 'Twelve Mile Delta', 'attraction', TWELVE_MILE, {
      play: 'nature',
      tips: ['Queenstown 往 Glenorchy 路上停靠。铺装窄弯路。'],
      cost_quotes: [quote('免费', 'NZD', 0, 0, true)],
      coord_source: 'Nominatim 2026-12-16',
    }),
    place('p0304-bobs', "Bob's Cove", 'attraction', BOBS_COVE, {
      play: 'nature',
      tips: ['湖边步道短停。'],
      cost_quotes: [quote('免费', 'NZD', 0, 0, true)],
      coord_source: 'Nominatim 2026-12-16',
    }),
    place('p0304-bennetts', 'Bennetts Bluff', 'attraction', BENNETTS, {
      play: 'nature',
      tips: ['观景停靠。'],
      cost_quotes: [quote('免费', 'NZD', 0, 0, true)],
      coord_source: 'Nominatim 2026-12-16',
    }),
    place('p0304-wharf', 'Glenorchy 码头 / 红棚屋', 'attraction', GLENORCHY_WHARF, {
      play: 'city',
      tips: [
        '码头、红棚屋、潟湖步道一带。Dart River 快艇、4WD 等付费项目本轮不纳入默认节点。',
      ],
      cost_quotes: [quote('免费步行区域', 'NZD', 0, 0, true)],
      coord_source: 'Nominatim 2026-12-16',
    }),
    place('p0304-paradise', 'Paradise 方向观景', 'attraction', PARADISE, {
      play: 'nature',
      is_optional: true,
      tips: [
        '可选。Glenorchy 以北多为碎石路；若租车合同不允许非铺装道路，则不进入，在 Glenorchy 折返。',
      ],
      cost_quotes: [quote('免费观景（可选）', 'NZD', 0, 0, true)],
      coord_source: 'Nominatim 2026-12-16',
    }),
    pine('p0304-loop', '开回松木一带', ['环线返回松木后再去 Apex 还车。']),
    place('p0304-apex', 'Apex 还车', 'transit', APEX, {
      start_time: '17:00',
      address: '32 Lucas Place',
      tips: ['环线后还车。柜台时刻与超时规则待租车条款确认。还完可打车回松木。'],
    }),
    pine('p0304-back', '回到松木', ['当晚仍住松木。']),
  ], [
    hop('e0304-1', 'p0304-pine', 'p0304-twelve', 'taxi', 15, '开车。OSRM：12.7 公里、15 分钟', 12697),
    hop('e0304-2', 'p0304-twelve', 'p0304-bobs', 'taxi', 6, '开车。OSRM：3.7 公里、6 分钟', 3690),
    hop('e0304-3', 'p0304-bobs', 'p0304-bennetts', 'taxi', 9, '开车。OSRM：10.3 公里、9 分钟', 10261),
    hop('e0304-4', 'p0304-bennetts', 'p0304-wharf', 'taxi', 19, '开车。OSRM：22.6 公里、19 分钟', 22550),
    hop('e0304-5', 'p0304-wharf', 'p0304-paradise', 'taxi', 5, '开车。OSRM：4.0 公里、5 分钟。若合同不允许非铺装路则跳过', 4032),
    hop('e0304-6', 'p0304-paradise', 'p0304-loop', 'taxi', 43, '开车返回松木一带。OSRM：50.1 公里、43 分钟', 50148),
    hop('e0304-7', 'p0304-loop', 'p0304-apex', 'taxi', 12, '开车去 Apex 还车。OSRM：8.4 公里、12 分钟', 8375),
    { ...hop('e0304-8', 'p0304-apex', 'p0304-back', 'taxi', 12, '打车回松木。车费没有标价'), route_source: 'estimate；未写入伪几何', geometry: undefined },
  ]);

  const leave = day(startIndex + 6, '2027-03-03', '周三', '20:30 离开皇后镇。经奥克兰、浦东回成都（未出票）', [
    pine('p0305-pine', 'Pinewood Queenstown', [
      '退房。20:30 起飞，按国际航班起飞前 3 小时，17:30 前到机场。',
    ]),
    place('p0305-airport', '皇后镇机场', 'airport', ZQN, {
      start_time: '20:30',
      tips: [
        '计划航班（未出票）：Kayak 2026-12-17 Best/最便宜，新西兰航空经奥克兰、浦东，20:30 皇后镇起飞，次日约 15:00 到成都（页面 8:30 pm – 3:00 pm+1）；经奥克兰停 1 小时 35 分、上海浦东停 4 小时 30 分。单人约 534 美元（页面 1 位乘客）。',
        '首段时刻与公开表 NZ628（ZQN 20:30）一致；Kayak 列表页未展开航班号。奥克兰之后国航各段航班号：本次快照未读出，不编造。',
        '同日亦有约 540 美元的 NZ+国航等同路径选项。过境 / 行李与两人合计下单前再核。美元参考价不折入已确认人民币总额。',
      ],
      cost_quotes: [
        quote(
          '皇后镇→成都，NZ628 + 国航（经 AKL/PVG）',
          'AUD',
          null,
          null,
          false,
          'Kayak 2026-12-17 Best：约 USD 534/人（页面 1 位乘客）。首段对照 NZ628；国航段航班号快照未读出。未出票，不计入已确认总额。',
        ),
      ],
    }),
  ], [
    hop('e0305-1', 'p0305-pine', 'p0305-airport', 'taxi', 14, '去机场。OSRM：9.6 公里、14 分钟。车费没有标价', 9600),
  ]);

  // 2 月 27 日：下午 17:29 前在 Apex 取车、开回松木之后，晚上再去吉布斯顿。
  town.label = '逛镇，下午取车，晚上吉布斯顿看银河。米尔福德若改期，这一天改飞';
  gibbstonNight(town, 'p0302', 'p0302-back', {
    start: '22:20',
    end: '23:05',
    duration: 45,
    dwell: '22:20–23:05（月出前）',
    backNote: '月出前离开，大约 23:45 到松木。',
    tips: [
      '与 3 月 1 日同一观星点，同一段往返松木。下午 17:29 前在 Apex 取车、开回松木之后再出发；还没取到车就不要排这一晚。',
      '按 PyEphem 4.2.1 对 91 Gibbston Back Road 计算：当晚天文昏影结束约 22:21，月出约 23:09（月相约 62%）。无月的暗夜大约 22:20 到 23:05，约 45 分钟，比 3 月 1 日短。',
      '停在路边，人留在公路上。朝南的山大约 20°，亮带在天顶附近。',
    ],
  });

  // 2 月 28 日：车已在手上，晚上从松木去吉布斯顿再回松木。
  citywalk.label = 'City walk：滨湖码头到花园半岛。晚上吉布斯顿看银河';
  gibbstonNight(citywalk, 'p2-qtcw', 'p2-qtcw-back', {
    start: '22:20',
    end: '23:45',
    duration: 85,
    dwell: '22:20–23:45（月出前）',
    backNote: '月出前离开，大约次日 00:25 到松木。',
    tips: [
      '与 3 月 1 日同一观星点，同一段往返松木。27 日已取车，车在手上，自己开去。',
      '按 PyEphem 4.2.1 对 91 Gibbston Back Road 计算：当晚天文昏影结束约 22:19，月出约 23:48（月相约 53%）。无月的暗夜大约 22:20 到 23:45，约 1 小时 25 分。',
      '停在路边，人留在公路上。朝南的山大约 20°，亮带在天顶附近。',
    ],
  });

  // 用户 2026-12-17 确认：3 月 1 日地区是瓦纳卡。日期条、流程、开销标题看 day.region，概览优先看 node.region，所以两者都改。
  // 活动不变；住宿仍是皇后镇松木，只把这一天节点的地区标成瓦纳卡，地址和坐标不动。
  drive.region = '瓦纳卡';
  for (const node of drive.nodes) node.region = '瓦纳卡';

  return [arrive, milford, town, citywalk, drive, glenorchy, leave];
}


/**
 * 霍巴特段现为 2/21-2/24，没有周六。萨拉曼卡集市（仅周六）不排进两人行程。
 * 从基线挪过来的集市节点删掉；大卫公园与冰淇淋已放在 2 月 24 日续住日。
 */
function stripSalamancaMarket(itinerary: Itinerary): void {
  const drop = new Set(['d20270220-n2', 'd20270220-n3', 'd20270220-n4', 'd20270220-n6']);
  for (const day of itinerary.days) {
    if (day.region !== '霍巴特') continue;
    // 2 月 24 日续住日自己挂了公园与冰淇淋，不要再清。
    if (day.date === '2027-02-24') continue;
    const before = day.nodes.length;
    day.nodes = day.nodes.filter((n) => !drop.has(n.id));
    day.edges = day.edges.filter((e) => !drop.has(e.from) && !drop.has(e.to));
    if (day.nodes.length !== before) {
      day.label = '续住霍巴特。市区餐饮可选';
      const hotel = day.nodes.find((n) => n.category === 'hotel');
      if (hotel) {
        const tip = '萨拉曼卡集市只在周六；本段霍巴特停留不含周六，集市未排进两人行程。Lark / Drunken Admiral 等餐饮可选。';
        if (!(hotel.tips ?? []).some((t) => t.includes('萨拉曼卡集市只在周六'))) {
          hotel.tips = [...(hotel.tips ?? []).filter((t) => !t.includes('萨拉曼卡')), tip];
        }
      }
    }
  }
}
/** 删掉顺延后的基督城及以后南岛四人线，补上霍巴特续住，再接两人的皇后镇几天。 */
export function applyPairNewZealand(itinerary: Itinerary): void {
  // 墨尔本多一天后：霍巴特基线日为 2/21 抵达、2/22 Pennicott、2/23 市区餐饮；2/24 起由本函数续写。
  const kept = itinerary.days.filter((item) => item.date < '2027-02-24');
  applyPairHobartStay(kept);
  const start = (kept[kept.length - 1]?.day_index ?? 0) + 1;
  const hobart = hobartStayDays(start);
  const added = pairDays(start + hobart.length);
  const checkout = waterfront(
    'p0228-stay',
    'Hobart Waterfront Apartments',
    [
      '退房。公寓 10:00 前退房。12:25 起飞（NZ196），按国际航班起飞前 3 小时，09:25 前到机场。Kayak 2026-12-17 查询；未出票。',
    ],
  );
  added[0].nodes = [checkout, ...added[0].nodes];
  added[0].edges = [
    {
      id: 'e0228-stay',
      from: 'p0228-stay',
      to: 'p0228-hba',
      type: 'primary',
      transport_mode: 'taxi',
      duration_minutes: 18,
      distance_meters: 18500,
      label: '去机场。OSRM：18.5 公里、18 分钟。车费没有标价',
      route_source: 'OSRM 2026-12-05',
      geometry: [
      [147.33118, -42.88428],
      [147.33207, -42.8813],
      [147.33425, -42.87832],
      [147.33398, -42.87269],
      [147.33591, -42.86588],
      [147.35228, -42.86364],
      [147.35836, -42.86271],
      [147.36923, -42.86077],
      [147.37933, -42.85493],
      [147.41222, -42.85583],
      [147.41919, -42.85161],
      [147.42378, -42.8414],
      [147.44368, -42.83896],
      [147.47154, -42.83502],
      [147.48681, -42.83221],
      [147.48766, -42.83288],
      [147.49195, -42.83364],
      [147.49426, -42.8355],
      [147.5043, -42.83764],
      [147.50523, -42.83819],
      [147.50744, -42.83659],
    ],
    },
    ...added[0].edges,
  ];
  const live = new Set(kept.flatMap((item) => item.nodes.map((node) => node.id)));
  for (const item of [...hobart, ...added]) {
    for (const node of item.nodes) live.add(node.id);
  }
  itinerary.days = [...kept, ...hobart, ...added];
  itinerary.cross_day_edges = (itinerary.cross_day_edges ?? []).filter(
    (edge) => live.has(edge.from) && live.has(edge.to),
  );
  const hbaArriveHotel = kept.find((d) => d.date === '2027-02-21')?.nodes.find((n) => n.id === 'd20270218-n6');
  const hbaPenn = kept.find((d) => d.date === '2027-02-22')?.nodes.find((n) => n.id === 'd20270219-n1');
  const hbaDin = kept.find((d) => d.date === '2027-02-23')?.nodes.find((n) => n.id === 'd20270220-n1');
  const chain = [
    hbaArriveHotel?.id,
    hbaPenn?.id,
    hbaDin?.id,
    ...hobart.map((item) => item.nodes[0].id),
    'p0228-stay',
  ].filter(Boolean) as string[];
  for (let i = 0; i < chain.length - 1; i += 1) {
    itinerary.cross_day_edges.push(stayHop('xd-pair-stay-' + (i + 1), chain[i], chain[i + 1]));
  }
  stripSalamancaMarket(itinerary);
}

const PAIR_QUEENSTOWN_BEFORE: DigestStop = {
  region: '皇后镇',
  country: '新西兰',
  when: '2 月 25–28 日',
  items: [
    { icon: '✈️', text: '霍巴特经奥克兰到皇后镇' },
    { icon: '🛩️', text: '米尔福德，酒店接' },
    { icon: '🚤', text: '鲨鱼快艇' },
    { icon: '🦘', text: '几维鸟园' },
    { icon: '🚠', text: '天际线缆车' },
    { icon: '🛷', text: '天际线滑板' },
    { icon: '🚶', text: '滨湖 City walk' },
    { icon: '🌌', text: '27、28 日晚上吉布斯顿看银河' },
  ],
};

const PAIR_WANAKA: DigestStop = {
  region: '瓦纳卡',
  country: '新西兰',
  when: '3 月 1 日',
  items: [
    { icon: '🪂', text: '瓦纳卡跳伞' },
    { icon: '🏞', text: '瓦纳卡的树' },
    { icon: '🎯', text: 'Real Guns' },
    { icon: '🏞', text: '箭镇' },
    { icon: '🌌', text: '吉布斯顿看银河' },
  ],
};

const PAIR_QUEENSTOWN_AFTER: DigestStop = {
  region: '皇后镇',
  country: '新西兰',
  when: '3 月 2–3 日',
  items: [
    { icon: '🏞', text: 'Glenorchy / Paradise 环线' },
    { icon: '✈️', text: '3 月 3 日离开皇后镇' },
  ],
};

export function digestForParty(party: 2 | 4): DigestStop[] {
  if (party === 4) return DIGEST_STOPS;
  const beforeNz = DIGEST_STOPS.filter((stop) => stop.country !== '新西兰').map((stop) => {
    if (stop.region === '悉尼') {
      return {
        ...stop,
        when: '2 月 14–16 日',
        items: [
          ...stop.items,
          { icon: '🏊', text: 'Bondi Icebergs' },
          { icon: '🚶', text: 'Bondi → Bronte 步道' },
          { icon: '🛒', text: '悉尼鱼市场' },
          { icon: '🏛', text: 'QVB' },
          { icon: '🏛', text: "St Mary's Cathedral" },
        ],
      };
    }
    if (stop.region === '墨尔本') {
      return {
        ...stop,
        when: '2 月 17–20 日',
        items: [
          ...stop.items,
          { icon: '🦘', text: 'Maru Koala（含可选 Quokka）' },
          { icon: '🐧', text: '菲利普岛企鹅归巢' },
          { icon: '🚶', text: '巷弄与拱廊 City walk' },
        ],
      };
    }
    if (stop.region === '霍巴特') {
      return {
        ...stop,
        when: '2 月 21–24 日',
        // 霍巴特段缩短后只剩：21 日喀斯喀特、22 日 Pennicott 巡航、24 日大卫公园。
        // 四人概览里的萨拉曼卡集市（仅周六）不在本段，且大卫公园只列一次。
        items: [
          { icon: '🍺', text: '喀斯喀特啤酒厂' },
          { icon: '⛴', text: 'Pennicott Wilderness Journeys' },
          { icon: '🚶', text: '亚瑟港' },
          { icon: '🏞', text: '皮勒角' },
          { icon: '🏞', text: '鹰颈峡' },
          { icon: '🦘', text: 'Tasmanian Devil Unzoo' },
          { icon: '🚶', text: '大卫公园' },
        ],
      };
    }
    return stop;
  });
  return [...beforeNz, PAIR_QUEENSTOWN_BEFORE, PAIR_WANAKA, PAIR_QUEENSTOWN_AFTER];
}
