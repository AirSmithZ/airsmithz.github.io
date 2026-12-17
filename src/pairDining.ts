import type { CostQuote, DayPlan, Itinerary, QuoteCurrency, TripEdge, TripNode } from './types';
import roads from './data/pairDiningRoads.json';

const roadOf = roads as unknown as Record<string, DiningRoute>;

interface DiningRoute {
  profile: 'foot' | 'driving';
  distance_meters: number;
  duration_seconds: number;
  geometry: [number, number][];
  source: string;
}

/**
 * 两人版餐饮候选：把 IT-08 各城餐厅/小吃落成可选节点。
 * 仅 seedDoc(2) 调用；不改 anzTrip.json / seedDoc(4)。
 * 社交价格只写 tips，CostQuote 的 per_person/party 保持 null。
 * 坐标均来自 Nominatim 可核对匹配（2026-12-17）。
 */

const SOCIAL = '收藏笔记口径，未核实';

function quote(
  item: string,
  currency: QuoteCurrency,
  note: string,
): CostQuote {
  return { item, currency, per_person: null, party: null, in_total: false, note };
}

function food(
  id: string,
  name: string,
  category: 'restaurant' | 'snack',
  region: string,
  lat: number,
  lng: number,
  extra: Partial<TripNode>,
): TripNode {
  return {
    id,
    name,
    category,
    lat,
    lng,
    region,
    is_optional: true,
    tips: [],
    cost_quotes: [],
    coord_confidence: 'high',
    coord_source: 'Nominatim 2026-12-17',
    ...extra,
  };
}

/**
 * 可选餐饮边：几何、距离、时长都取自 pairDiningRoads.json 里同一条 OSRM 查询结果，
 * 步行用 routed-foot，跨海用 routed-car（只作路网参考，不是公交/渡轮轨迹）。
 * 没有查询结果时不写几何，route_source 写明原因。
 */
function altWalk(
  id: string,
  from: string,
  to: string,
  label: string,
  mode: TripEdge['transport_mode'] = 'walk',
): TripEdge {
  const route = roadOf[id];
  if (!route) {
    return {
      id,
      from,
      to,
      type: 'alternative',
      transport_mode: mode,
      duration_minutes: 0,
      label,
      route_source: '未取到路网几何，留空',
    };
  }
  const minutes = Math.max(1, Math.round(route.duration_seconds / 60));
  const km = (route.distance_meters / 1000).toFixed(1);
  const kind = route.profile === 'foot' ? '步行' : '驾车路网参考';
  return {
    id,
    from,
    to,
    type: 'alternative',
    transport_mode: mode,
    duration_minutes: minutes,
    distance_meters: route.distance_meters,
    label: `${label}。OSRM ${kind}约 ${km} 公里、${minutes} 分钟`,
    route_source: route.source,
    geometry: route.geometry,
  };
}

function dayOn(days: DayPlan[], date: string, region?: string): DayPlan | undefined {
  return days.find((d) => d.date === date && (!region || d.region === region));
}

function addOptional(
  day: DayPlan,
  node: TripNode,
  fromId: string,
  edgeId: string,
  edgeLabel: string,
  mode: TripEdge['transport_mode'] = 'walk',
): void {
  if (day.nodes.some((n) => n.id === node.id)) return;
  day.nodes.push(node);
  if (!day.edges.some((e) => e.id === edgeId)) {
    day.edges.push(altWalk(edgeId, fromId, node.id, edgeLabel, mode));
  }
}

function replaceTip(node: TripNode, match: string, next: string): void {
  const tips = node.tips ?? [];
  const kept = tips.filter((t) => !t.includes(match));
  node.tips = [...kept, next];
}

function appendTipOnce(node: TripNode, tip: string, key: string): void {
  if ((node.tips ?? []).some((t) => t.includes(key))) return;
  node.tips = [...(node.tips ?? []), tip];
}

function patchHongKong(days: DayPlan[]): void {
  const d8 = dayOn(days, '2027-02-08', '香港');
  const d9 = dayOn(days, '2027-02-09', '香港');
  if (!d8 || !d9) return;

  // 2/8 晚：尖沙咀/佐敦线
  addOptional(
    d8,
    food('p2-din-hk-adc', '澳洲牛奶公司', 'restaurant', '香港', 22.3046126, 114.1705943, {
      name_en: 'Australia Dairy Company',
      address: '47 Parkes Street, Jordan（白加士街）',
      tips: [
        '炒蛋多士、蛋白炖鲜奶。IT-08 晚餐候选。',
        `${SOCIAL}；菜单价未填 CostQuote。`,
      ],
      cost_quotes: [quote('餐饮（未核实）', 'CNY', '社交线索未核实；港币价见 tips')],
      place_id: 'osm:node:4106956091',
    }),
    'd20270208-n5',
    'e-p2-din-hk-adc',
    '可选：尖沙咀天星码头步行到佐敦澳洲牛奶公司',
  );

  addOptional(
    d8,
    food('p2-din-hk-kaikai', '佳佳甜品', 'snack', '香港', 22.3064808, 114.1712911, {
      name_en: 'Kai Kai Dessert',
      address: '29 Ning Po Street, Yau Ma Tei（宁波街）',
      tips: [
        '芝麻糊、杨枝甘露 / 姜汁汤圆，晚餐后收尾候选。',
        `${SOCIAL}：约 HK$30–45。`,
      ],
      cost_quotes: [quote('甜品（未核实）', 'CNY', '社交约 HK$30–45；未核实')],
      place_id: 'osm:node:4784563321',
    }),
    'd20270208-n5',
    'e-p2-din-hk-kaikai',
    '可选：尖沙咀天星码头一带到佳佳甜品',
  );

  addOptional(
    d8,
    food('p2-din-hk-feijie', '肥姐小食店', 'snack', '香港', 22.3157363, 114.1717488, {
      name_en: 'Fei Jie',
      address: 'Shop 4A, G/F, 55 Dundas Street, Mong Kok（OpenRice）；OSM 记为花园街 55 号同段',
      tips: [
        '卤味生肠、墨鱼。约 13:00 开档。',
        `${SOCIAL}：皇牌套餐有 HK$30 与 HK$46 两种估计，待菜单核实。`,
        '坐标：Nominatim POI「肥姐小食店 Fei Jie」；OpenRice 地址为登打士街 55 号，OSM 门牌写花园街 55 号，同旺角段。',
      ],
      cost_quotes: [quote('小吃（未核实）', 'CNY', '社交约 HK$30–46；未核实')],
      coord_confidence: 'high',
      place_id: 'osm:fei-jie',
    }),
    'd20270208-n5',
    'e-p2-din-hk-feijie',
    '可选：尖沙咀/佐敦线延伸到旺角肥姐小食店',
  );

  // 2/9 早：深水埗 + 太子早餐，从九龙站岔出
  addOptional(
    d9,
    food('p2-din-hk-kungwo', '公和荳品厂', 'snack', '香港', 22.331084, 114.1635885, {
      name_en: 'Kung Wo Beancurd Factory',
      address: 'G/F, 118 Pei Ho Street, Sham Shui Po（北河街 118 号地铺，OpenRice）',
      tips: [
        '现磨豆浆、煎酿三宝、豆花。深水埗线候选。',
        `${SOCIAL}。`,
        '坐标：Nominatim 地址匹配 118–124 北河街公寓门牌（店名未单独入库）。',
      ],
      cost_quotes: [quote('小吃（未核实）', 'CNY', '社交价格未核实')],
      coord_confidence: 'medium',
      coord_source: 'Nominatim 2026-12-17 address 118–124 Pei Ho Street；OpenRice 地址核对',
    }),
    'd20270209-n1',
    'e-p2-din-hk-kungwo',
    '可选：九龙站步行到深水埗公和荳品厂',
  );

  addOptional(
    d9,
    food('p2-din-hk-hopyik', '合益泰小食', 'snack', '香港', 22.3305259, 114.1611813, {
      name_en: 'Hop Yik Tai',
      address: 'G/F, 121 Kweilin Street, Sham Shui Po（桂林街 121 号地铺，OpenRice）',
      tips: [
        '现拉肠粉。只收现金；早上 7 点前后排队较短。',
        `${SOCIAL}：约 HK$25。`,
        '坐标：Nominatim 地址匹配 121 桂林街门牌。',
      ],
      cost_quotes: [quote('肠粉（未核实）', 'CNY', '社交约 HK$25；未核实')],
      coord_confidence: 'medium',
      coord_source: 'Nominatim 2026-12-17 address 121 Kweilin Street；OpenRice 地址核对',
    }),
    'd20270209-n1',
    'e-p2-din-hk-hopyik',
    '可选：九龙站到深水埗合益泰',
  );

  addOptional(
    d9,
    food('p2-din-hk-waikee', '维记咖啡粉面', 'snack', '香港', 22.3316131, 114.1633949, {
      name_en: 'Wai Kee Noodle Cafe',
      address: 'G/F, 62 & 66 Fuk Wing Street / Shop D, 165–167 Pei Ho Street, Sham Shui Po（FeeHK）',
      tips: [
        '猪肝捞面 + 咖啡 / 奶茶，街坊食堂。',
        `${SOCIAL}。`,
      ],
      cost_quotes: [quote('粉面（未核实）', 'CNY', '社交价格未核实')],
      place_id: 'osm:wai-kee-noodle',
    }),
    'd20270209-n1',
    'e-p2-din-hk-waikee',
    '可选：九龙站到深水埗维记',
  );

  addOptional(
    d9,
    food('p2-din-hk-kamwah', '金华冰厅', 'snack', '香港', 22.3222989, 114.1697498, {
      name_en: 'Kam Wah Cafe',
      address: 'G/F, 47 Bute Street, Prince Edward（弼街 47 号地铺，OpenRice）',
      tips: [
        '菠萝油，早餐候选。社交口径 06:30 开门。',
        `${SOCIAL}：约 HK$78。`,
      ],
      cost_quotes: [quote('早餐（未核实）', 'CNY', '社交约 HK$78；未核实')],
      place_id: 'osm:kam-wah-cafe',
    }),
    'd20270209-n1',
    'e-p2-din-hk-kamwah',
    '可选：九龙站到太子金华冰厅',
  );

  // 次要备选：能定位到可核对坐标的建成可选节点。2/8 晚九龙一侧，2/9 在港岛（中环 / 湾仔）。
  const hkSecondary8: Array<[TripNode, string]> = [
    [food('p2-din-hk-coconut', '椰汁大王', 'snack', '香港', 22.30585, 114.17059, {
      address: '佐敦白加士街 89C 号地下（FeeHK）',
      tips: ['鲜椰汁加花奶。', `${SOCIAL}：约 HK$20。`, '坐标：香港政府地址查询 ALS 对白加士街 89 号的门牌点；89C 与 89 号相邻。'],
      cost_quotes: [quote('椰汁（未核实）', 'CNY', '社交约 HK$20；未核实')],
      coord_confidence: 'medium',
      coord_source: '香港 ALS 2026-12-17：89 Parkes Street（22.30585, 114.17059）；FeeHK 地址 89C',
    }), '可选：尖沙咀天星码头到佐敦椰汁大王'],
    [food('p2-din-hk-tungtat', '通达食店', 'snack', '香港', 22.3138681, 114.1707575, {
      address: '油麻地碧街 48 号地铺（FeeHK）',
      tips: ['咖喱鱼蛋，现金。', `${SOCIAL}：约 HK$15–20。`, '坐标：Nominatim 门牌 44–48 碧街。'],
      cost_quotes: [quote('咖喱鱼蛋（未核实）', 'CNY', '社交约 HK$15–20；未核实')],
      coord_confidence: 'medium',
      coord_source: 'Nominatim 2026-12-17 node 44–48 Pitt Street；FeeHK 地址核对',
      place_id: 'osm:node:11251947452',
    }), '可选：尖沙咀天星码头到油麻地通达食店'],
    [food('p2-din-hk-kadorar', '加多娜面包店（嘉多娜餅店）', 'snack', '香港', 22.3138995, 114.1709924, {
      name_en: 'Kadorar Bakery',
      address: '油麻地碧街 54 号地下（嘉多娜官网门市）',
      tips: ['布甸包下午出炉。文档写作“加多娜”，官网为嘉多娜餅店。', `${SOCIAL}。`],
      cost_quotes: [quote('面包（未核实）', 'CNY', '社交价格未核实')],
      coord_source: 'Nominatim 2026-12-17 POI Kadorar et Levain, 54 Pitt Street；官网门市核对',
      place_id: 'osm:node:13255207101',
    }), '可选：尖沙咀天星码头到油麻地嘉多娜'],
    [food('p2-din-hk-sumkee', '深仔记茶餐厅', 'restaurant', '香港', 22.2975761, 114.1702970, {
      address: '尖沙咀亚士厘道 29–39 号九龙中心大厦地下 A 号铺（卫生署）',
      tips: ['烧腊滑蛋饭。', `${SOCIAL}：约 HK$70。`, '坐标：Nominatim 建筑「九龍中心 Kowloon Centre」亚士厘道 33 号，在 29–39 号范围内。'],
      cost_quotes: [quote('茶餐厅（未核实）', 'CNY', '社交约 HK$70；未核实')],
      coord_confidence: 'medium',
      coord_source: 'Nominatim 2026-12-17 way 693487469 九龍中心 33 Ashley Road；卫生署地址核对',
      place_id: 'osm:way:693487469',
    }), '可选：尖沙咀天星码头到亚士厘道深仔记'],
    [food('p2-din-hk-bakehouse', 'Bakehouse（尖沙咀汉口道店）', 'snack', '香港', 22.2978593, 114.1711540, {
      name_en: 'Bakehouse Tsim Sha Tsui',
      address: 'G/F, 44 Hankow Road, Tsim Sha Tsui（Bakehouse 官网分店）',
      tips: ['蛋挞。Bakehouse 有多分店，这里取九龙一侧的尖沙咀汉口道店。', `${SOCIAL}：约 HK$15。`],
      cost_quotes: [quote('蛋挞（未核实）', 'CNY', '社交约 HK$15；未核实')],
      coord_source: 'Nominatim 2026-12-17 POI Bakehouse 44 Hankow Road；官网分店核对',
      place_id: 'osm:node:10880215911',
    }), '可选：尖沙咀天星码头到 Bakehouse 汉口道店'],
    [food('p2-din-hk-kungfu', '功夫点心（油麻地店）', 'restaurant', '香港', 22.3121276, 114.1703838, {
      address: '油麻地砵兰街 10–16 号宜发大厦地下 B&C 铺（FeeHK）',
      tips: ['晚餐备选，中等。文档未指定分店，取九龙一侧油麻地店。', `${SOCIAL}。`],
      cost_quotes: [quote('点心（未核实）', 'CNY', '社交价格未核实')],
      coord_confidence: 'medium',
      coord_source: 'Nominatim 2026-12-17 way 694539973 宜發大廈 10–16 Portland Street；FeeHK 地址核对',
      place_id: 'osm:way:694539973',
    }), '可选：尖沙咀天星码头到油麻地功夫点心'],
    [food('p2-din-hk-honba', 'Honba（本場 HONBA IZAKAYA）', 'restaurant', '香港', 22.3177849, 114.1699228, {
      address: '旺角弥敦道 628 号琼华中心 16 楼（OpenRice）',
      tips: ['烤肉放题，晚餐备选，中等偏上。', `${SOCIAL}：约 HK$80–100。`, '坐标：Nominatim 建筑「瓊華中心 King Wah Centre」628 号。'],
      cost_quotes: [quote('烤肉放题（未核实）', 'CNY', '社交约 HK$80–100；未核实')],
      coord_confidence: 'medium',
      coord_source: 'Nominatim 2026-12-17 way 316843232 瓊華中心；OpenRice 地址核对',
      place_id: 'osm:way:316843232',
    }), '可选：尖沙咀天星码头到旺角 Honba'],
    [food('p2-din-hk-fungcho', '凤雏炖鸡', 'restaurant', '香港', 22.32121, 114.16919, {
      address: '旺角弥敦道 726 号 10 楼（FeeHK）',
      tips: ['晚餐备选，偏低。', `${SOCIAL}。`],
      cost_quotes: [quote('炖鸡（未核实）', 'CNY', '社交价格未核实')],
      coord_confidence: 'medium',
      coord_source: '香港 ALS 2026-12-17：726 Nathan Road（22.32121, 114.16919）；FeeHK 地址核对',
    }), '可选：尖沙咀天星码头到旺角凤雏炖鸡'],
    [food('p2-din-hk-heshe', 'HeSheEat', 'snack', '香港', 22.3191374, 114.1712890, {
      address: '旺角花园街 17 号（OSM）',
      tips: ['牛角包雪糕，夜宵备注。', `${SOCIAL}。`],
      cost_quotes: [quote('夜宵（未核实）', 'CNY', '社交价格未核实')],
      place_id: 'osm:node:12038023830',
    }), '可选：尖沙咀天星码头到旺角 HeSheEat'],
  ];
  for (const [node, label] of hkSecondary8) {
    addOptional(d8, node, 'd20270208-n5', `e-${node.id}`, label);
  }

  const hkSecondary9: Array<[TripNode, string, TripEdge['transport_mode']]> = [
    [food('p2-din-hk-lanfong', '兰芳园（中环）', 'restaurant', '香港', 22.28264, 114.1538, {
      name_en: 'Lan Fong Yuen',
      address: '中环结志街 2 号地铺（FeeHK）',
      tips: ['丝袜奶茶 + 葱油鸡扒捞丁。', `${SOCIAL}：约 HK$50。`],
      cost_quotes: [quote('茶餐厅（未核实）', 'CNY', '社交约 HK$50；未核实')],
      place_id: 'osm:node:3493470992',
    }), '可选：中环天星码头步行到兰芳园', 'walk'],
    [food('p2-din-hk-kaukee', '九记牛腩', 'restaurant', '香港', 22.2842291, 114.1525371, {
      name_en: 'Kau Kee',
      address: '中环歌赋街 21 号地铺（OpenRice）',
      tips: ['清汤牛腩面。', `${SOCIAL}：约 HK$60–70。`],
      cost_quotes: [quote('牛腩面（未核实）', 'CNY', '社交约 HK$60–70；未核实')],
      place_id: 'osm:node:4106961589',
    }), '可选：中环天星码头步行到九记牛腩', 'walk'],
    [food('p2-din-hk-singheung', '胜香园', 'restaurant', '香港', 22.284123, 114.1525359, {
      name_en: 'Sing Heung Yuen',
      address: '中环美轮街（OSM）；旅游发展局地址美轮街 2 号',
      tips: ['番茄牛肉通心粉。', `${SOCIAL}：约 HK$50。`],
      cost_quotes: [quote('茶餐厅（未核实）', 'CNY', '社交约 HK$50；未核实')],
      place_id: 'osm:node:4106960593',
    }), '可选：中环天星码头步行到胜香园', 'walk'],
    [food('p2-din-hk-cdessert', '聪嫂甜品（C Dessert 湾仔）', 'snack', '香港', 22.27695, 114.17094, {
      address: '湾仔庄士敦道 35–45 号利文楼地下 1D 号铺（OpenRice）',
      tips: ['龙眼冰。在湾仔，不在中环。', `${SOCIAL}：约 HK$41。`],
      cost_quotes: [quote('甜品（未核实）', 'CNY', '社交约 HK$41；未核实')],
      coord_confidence: 'medium',
      coord_source: '香港 ALS 2026-12-17：Newman House 35 Johnston Road（22.27695, 114.17094）；OpenRice 地址核对',
    }), '可选：中环天星码头到湾仔聪嫂甜品', 'walk'],
    [food('p2-din-hk-heekee', '喜记避风塘炒辣蟹', 'restaurant', '香港', 22.28004, 114.17968, {
      name_en: 'Hee Kee Fried Crab Expert',
      address: '湾仔谢斐道 379–389 号特丽楼地下 1–4 号（卫生署）',
      tips: ['晚餐备选，偏高。', `${SOCIAL}。`],
      cost_quotes: [quote('辣蟹（未核实）', 'CNY', '社交价格未核实')],
      place_id: 'osm:node:629118678',
    }), '可选：中环天星码头到湾仔喜记', 'walk'],
  ];
  for (const [node, label, mode] of hkSecondary9) {
    addOptional(d9, node, 'd20270209-n4', `e-${node.id}`, label, mode);
  }

  const star = d8.nodes.find((n) => n.id === 'd20270208-n4');
  if (star) {
    const old = '两人版餐饮次要备选';
    star.tips = (star.tips ?? []).filter((t) => !t.includes(old));
    appendTipOnce(
      star,
      [
        '两人版餐饮次要备选已建成可选节点：2/8 九龙一侧有椰汁大王、通达食店、嘉多娜、深仔记、Bakehouse 汉口道店、功夫点心油麻地店、Honba、凤雏炖鸡、HeSheEat；2/9 港岛有兰芳园、九记牛腩、胜香园、聪嫂甜品、喜记。',
        'Bakehouse 与功夫点心有多分店，文档未指定，分别取尖沙咀汉口道店和油麻地店。',
        `香港社交预算线索（${SOCIAL}，不入 in_total）：餐饮两天约 CN¥280–420；市内交通 CN¥40–60；门票/娱乐 CN¥70–170；合计不含购物约 CN¥1,800–2,900。`,
        '实用：小吃摊常现金或八达通；分量小适合拼吃；部分茶餐厅收 10% 服务费。',
      ].join(' '),
      '两人版餐饮次要备选已建成可选节点',
    );
  }

  for (const day of [d8, d9]) {
    for (const node of day.nodes) {
      if ((node.tips ?? []).some((t) => t.includes('社交餐饮预算只作城市备注'))) {
        replaceTip(
          node,
          '社交餐饮预算只作城市备注',
          '两人备注：香港只订 2/8 一晚；2/9 为离港 / 行李寄存，不生成第二晚住宿成本。主要与次要餐饮候选已建可选节点；社交预算仍只在备注。待酒店凭证复核。',
        );
      }
    }
  }
}

function patchCairns(days: DayPlan[]): void {
  const d10 = dayOn(days, '2027-02-10', '凯恩斯');
  const d12 = dayOn(days, '2027-02-12', '凯恩斯');
  const d13 = dayOn(days, '2027-02-13', '凯恩斯');
  if (!d10 || !d12 || !d13) return;

  const hotel10 = 'd20270210-n6';
  addOptional(
    d10,
    food('p2-din-cns-night', '凯恩斯夜市美食广场', 'snack', '凯恩斯', -16.9198892, 145.7770069, {
      name_en: 'Cairns Night Markets',
      address: 'Esplanade, Cairns City（约 71–75 一带）',
      tips: [
        '可丽饼、华夫、吉拿棒、芒果冰沙、烤串、韩式炸鸡。社交开放约 16:30–23:00。',
        `${SOCIAL}：人均约 AUD$40。`,
      ],
      cost_quotes: [quote('夜市餐饮（未核实）', 'AUD', '社交人均约 A$40；未核实')],
      place_id: 'osm:node:4230048191',
    }),
    hotel10,
    'e-p2-din-cns-night',
    '可选：公寓步行到夜市美食广场',
  );

  addOptional(
    d10,
    food('p2-din-cns-gelocchio', 'Gelocchio', 'snack', '凯恩斯', -16.9191273, 145.7764382, {
      address: '9/93 The Esplanade, Cairns City QLD 4870（Funtivities / 店址）',
      tips: [
        '冰淇淋 / 冰淇淋三明治。社交开放约 10:00–22:30。',
        `${SOCIAL}：约 AUD$7。`,
        '坐标：Nominatim 命中同号段 93A Esplanade（Mad Monkey Waterfront）；店址为 9/93 The Esplanade。',
      ],
      cost_quotes: [quote('冰淇淋（未核实）', 'AUD', '社交约 A$7；未核实')],
      coord_confidence: 'medium',
      coord_source: 'Nominatim 2026-12-17 93A Esplanade；店址 Funtivities 9/93 The Esplanade',
    }),
    hotel10,
    'e-p2-din-cns-gelocchio',
    '可选：公寓到 Esplanade Gelocchio',
  );

  addOptional(
    d10,
    food('p2-din-cns-prawn', 'Prawn Star', 'restaurant', '凯恩斯', -16.9204446, 145.7799607, {
      address: 'Pier Point Road, Berth 31, Cairns（queensland.com）',
      tips: [
        '船上冷餐海鲜：三文鱼、生蚝、大虾、龙虾。社交 11:00 起，热门时段等位。',
        `${SOCIAL}：人均约 AUD$80。`,
        '坐标：Nominatim 匹配 Pier Point Road（泊位 POI 未单独入库）。',
      ],
      cost_quotes: [quote('船上海鲜（未核实）', 'AUD', '社交人均约 A$80；未核实')],
      coord_confidence: 'medium',
      coord_source: 'Nominatim 2026-12-17 Pier Point Road；官方泊位 Berth 31',
    }),
    hotel10,
    'e-p2-din-cns-prawn',
    '可选：公寓到码头 Prawn Star',
  );

  addOptional(
    d10,
    food('p2-din-cns-imm', 'IMM Thai Cafe', 'restaurant', '凯恩斯', -16.9206417, 145.7765087, {
      name_en: 'IMM Thai',
      address: 'Abbott Street, Cairns City（OSM；打抛饭 / 炒米粉）',
      tips: [
        '泰餐。社交 17:00 起营业，可打包回酒店。',
        `${SOCIAL}：人均约 AUD$35。Ochre 需预约未列入；川香园中式备份未建节点。`,
      ],
      cost_quotes: [quote('泰餐（未核实）', 'AUD', '社交人均约 A$35；未核实')],
      place_id: 'osm:imm-thai-cairns',
    }),
    hotel10,
    'e-p2-din-cns-imm',
    '可选：公寓到 IMM Thai',
  );

  addOptional(
    d12,
    food('p2-din-cns-caffiend', 'Caffiend', 'snack', '凯恩斯', -16.9235436, 145.7755585, {
      address: '72 Grafton Street, Cairns City（OSM；IT-08 写 78 号，出行前再核门牌）',
      tips: [
        '早餐咖啡候选。',
        `${SOCIAL}：AUD$3–5。`,
        'OSM 门牌 72；文档写 Grafton Street 78，以现场门牌为准。',
      ],
      cost_quotes: [quote('咖啡（未核实）', 'AUD', '社交约 A$3–5；未核实')],
      coord_confidence: 'high',
      place_id: 'osm:caffiend-cairns',
    }),
    'd20270212-n1',
    'e-p2-din-cns-caffiend',
    '可选：出发前咖啡 Caffiend',
  );

  // 2/13 周六，Rusty's 周五至周日营业
  addOptional(
    d13,
    food('p2-din-cns-rustys', "Rusty's Markets", 'snack', '凯恩斯', -16.9244437, 145.7750754, {
      address: '57–89 Grafton Street, Cairns City',
      tips: [
        '热带果蔬与美食摊。仅周五至周日 05:00–16:00；2027-02-13 为周六可去。',
        '可与库兰达或出发日早餐搭配。',
        `${SOCIAL}。`,
      ],
      cost_quotes: [quote('市集餐饮（未核实）', 'AUD', '社交价格未核实')],
      place_id: 'osm:way:448639095',
    }),
    'd20270213-n1',
    'e-p2-din-cns-rustys',
    '可选：出发前逛 Rusty’s Markets',
  );
}

function patchSydney(days: DayPlan[]): void {
  const d14 = dayOn(days, '2027-02-14', '悉尼');
  const d16 = dayOn(days, '2027-02-16', '悉尼');
  if (!d14) return;

  addOptional(
    d14,
    food('p2-din-syd-dixon', 'Dixon Street 唐人街餐饮', 'restaurant', '悉尼', -33.8781515, 151.2040238, {
      address: 'Dixon Street, Chinatown, Haymarket',
      tips: [
        '抵达当晚就近：南京餃子、陈先生牛肉面、Campbell Street 甜品店等候选聚在唐人街一带。',
        '坐标为 Dixon Street 步行街匹配，不是单一店铺。',
        `${SOCIAL}。`,
      ],
      cost_quotes: [quote('唐人街餐饮（未核实）', 'AUD', '社交价格未核实')],
      coord_confidence: 'medium',
      coord_source: 'Nominatim 2026-12-17 Dixon Street pedestrian；片区匹配',
    }),
    'd20270214-n6',
    'e-p2-din-syd-dixon',
    '可选：公寓到唐人街 Dixon Street 一带解决晚餐',
  );

  addOptional(
    d14,
    food('p2-din-syd-messina', 'Gelato Messina（Darling Square）', 'snack', '悉尼', -33.8787092, 151.2025184, {
      name_en: 'Messina Darling Square',
      address: 'Little Hay Street, Darling Square, Haymarket',
      tips: [
        '饭后冰淇淋。',
        `${SOCIAL}。`,
      ],
      cost_quotes: [quote('冰淇淋（未核实）', 'AUD', '社交价格未核实')],
      place_id: 'osm:node:6901321187',
    }),
    'd20270214-n6',
    'e-p2-din-syd-messina',
    '可选：公寓到 Darling Square Messina',
  );

  const d15 = dayOn(days, '2027-02-15', '悉尼');
  if (d15) {
addOptional(
      d15,
      food('p2-din-syd-crown', 'Crown Hotel（Goulburn Street）', 'restaurant', '悉尼', -33.8782844, 151.2094542, {
        name_en: 'Crown Hotel',
        address: 'Elizabeth Street 与 Goulburn Street 交界，Sydney（Crown Hotel 官网）',
        tips: [
          '工作日午餐线索（2 月 15 日周一）：牛排配薯条 / 炸鸡排 / 炸鱼薯条。厨房打烊较早。',
          `${SOCIAL}：约 AUD$15。`,
          '悉尼另有 Surry Hills Cleveland Street 的同名 Crown Hotel，这里按官网地址取 Goulburn Street 这家。',
        ],
        cost_quotes: [quote('酒吧午餐（未核实）', 'AUD', '社交约 A$15；未核实')],
        coord_source: 'Nominatim 2026-12-17 POI Crown Hotel, Goulburn Street node 10290515407；官网地址核对',
        place_id: 'osm:node:10290515407',
      }),
      'd20270215-n1',
      'e-p2-din-syd-crown',
      '可选：公寓到 Crown Hotel',
    );
  
    }

  if (d16) {
    const fish = d16.nodes.find((n) => n.id === 'p2-syd3-fish');
    if (fish) {
      // 海鲜摊就在鱼市场内：建成可选节点，坐标沿用鱼市场节点的可核对坐标，同址不画边。
      const seafoodId = 'p2-din-syd-fishfood';
      if (!d16.nodes.some((n) => n.id === seafoodId)) {
        d16.nodes.push(food(seafoodId, '悉尼鱼市场海鲜摊', 'snack', '悉尼', fish.lat, fish.lng, {
          address: fish.address ?? '1 Bridge Road, Glebe',
          tips: [
            '生蚝、澳龙、炸鱼薯条等摊位，就在鱼市场内。',
            `${SOCIAL}：生蚝一打约 A$15、整只澳龙约 A$60、炸鱼薯条约 A$16；人均约 A$20–70。`,
            '与鱼市场游览节点同址，不另画路线。',
          ],
          cost_quotes: [quote('鱼市场海鲜（未核实）', 'AUD', '社交人均约 A$20–70；未核实')],
          coord_confidence: fish.coord_confidence,
          coord_source: `${fish.coord_source ?? '鱼市场节点'}；与 p2-syd3-fish 同址`,
        }));
      }
      fish.tips = (fish.tips ?? []).filter((t) => !t.includes('鱼市场海鲜摊候选'));
      appendTipOnce(
        fish,
        '海鲜摊已另建可选节点「悉尼鱼市场海鲜摊」（同址）。摊位营业时间出行日复核。',
        '海鲜摊已另建可选节点',
      );
      fish.tips = (fish.tips ?? []).map((t) =>
        t.includes('餐饮消费只作备注') ? '入场免费。海鲜摊价格不固化，见「悉尼鱼市场海鲜摊」可选节点。' : t,
      );
    }
  }

  for (const day of days.filter((d) => d.region === '悉尼')) {
    for (const node of day.nodes.filter((n) => ['d20270214-n6', 'd20270215-n1', 'p2-syd3-hotel'].includes(n.id))) {
      if ((node.tips ?? []).some((t) => t.includes('餐饮候选仅城市备注：Bar Totti') || t.includes('不新增确认价餐厅'))) {
        replaceTip(
          node,
          '餐饮候选',
          "餐饮候选：基线已有 Bar Totti's / Porteno；两人版另加唐人街、Messina 等可选节点。收藏笔记价格未核实。",
        );
      }
    }
  }
}

function patchMelbourne(days: DayPlan[]): void {
  const d17 = dayOn(days, '2027-02-17', '墨尔本'); // 市区步行日（顺延后）
  const d18 = dayOn(days, '2027-02-18', '墨尔本'); // 大洋路
  if (!d17) return;

  addOptional(
    d17,
    food('p2-din-mel-xl', '上海街小笼馆', 'restaurant', '墨尔本', -37.8132256, 144.962431, {
      name_en: 'Shanghai Street',
      address: '342 Little Bourke Street, Melbourne',
      tips: [
        '手工小笼包 / 饺子。营业参考 11:45–14:45、16:45–20:30；不接订位，错峰。',
        `${SOCIAL}。`,
      ],
      cost_quotes: [quote('小笼包（未核实）', 'AUD', '社交价格未核实')],
      place_id: 'osm:shanghai-street-mel',
    }),
    'd20270216-n3',
    'e-p2-din-mel-xl',
    '可选：公寓到上海街小笼馆',
  );

  addOptional(
    d17,
    food('p2-din-mel-shujinko', 'Shujinko', 'restaurant', '墨尔本', -37.8113261, 144.9671547, {
      address: '225 Russell Street, Melbourne',
      tips: [
        '24 小时拉面候选。',
        `${SOCIAL}。本地咖啡 Magic = 双份 ristretto 加牛奶；周末/公假可能有附加费。`,
        '坐标：Nominatim 地址匹配 225 Russell Street 门牌（店名未单独入库）。',
      ],
      cost_quotes: [quote('拉面（未核实）', 'AUD', '社交价格未核实')],
      coord_confidence: 'medium',
      coord_source: 'Nominatim 2026-12-17 address 225 Russell Street',
    }),
    'd20270216-n3',
    'e-p2-din-mel-shujinko',
    '可选：公寓到 Shujinko 拉面',
  );

  const d19 = dayOn(days, '2027-02-19', '墨尔本'); // 菲利普岛；周五市场开门
  if (d19) addOptional(
    d19,
    food('p2-din-mel-borek', 'The Borek Shop（女皇市场）', 'snack', '墨尔本', -37.8073881, 144.9573918, {
      address: 'Queen Victoria Market（店在市场内；OSM 用市场坐标）',
      tips: [
        '土耳其卷：芝士菠菜 / 香辣羊肉。',
        '市场：周二、周四 06:00–15:00，周五 06:00–17:00，周六 06:00–16:00，周日 09:00–16:00；周一、周三闭市。已改挂 2 月 19 日周五（开门）。当天是菲利普岛一日团，企鹅归巢在傍晚；人上午仍在市区、接送暂定酒店，Borek 仅作出发前可选。',
        `${SOCIAL}：约 AUD$6.50/个。`,
      ],
      cost_quotes: [quote('Borek（未核实）', 'AUD', '社交约 A$6.50；未核实')],
      coord_confidence: 'medium',
      coord_source: 'Nominatim 2026-12-17 Queen Victoria Market；摊位在市场内',
    }),
    'p2-phil-hotel',
    'e-p2-din-mel-borek',
    '可选：出发前到女皇市场 The Borek Shop（周五开门；菲利普岛日团，仅出发前）',
  );


  if (d18) {
    addOptional(
      d18,
      food('p2-din-mel-supper', 'Supper Inn', 'restaurant', '墨尔本', -37.8118709, 144.9661938, {
        address: '15 Celestial Avenue, Melbourne',
        tips: [
          '粤式宵夜。社交营业 17:30–次日 02:30；大洋路晚归兜底。',
          `${SOCIAL}。`,
        ],
        cost_quotes: [quote('宵夜（未核实）', 'AUD', '社交价格未核实')],
        place_id: 'osm:node:600746441',
      }),
      'd20270217-n6',
      'e-p2-din-mel-supper',
      '可选：大洋路回城后 Supper Inn 宵夜',
    );
  }

  for (const day of days.filter((d) => d.region === '墨尔本')) {
    for (const node of day.nodes.filter((n) => ['d20270216-n3', 'd20270217-n1', 'p2-phil-hotel'].includes(n.id))) {
      if ((node.tips ?? []).some((t) => t.includes('餐饮候选仅城市备注：Palermo') || t.includes('菲利普岛日团餐'))) {
        replaceTip(
          node,
          '餐饮候选',
          '餐饮候选：基线已有 Palermo / Max on Hardware；两人版另加女皇市场 Borek、上海街小笼馆、Shujinko、Supper Inn 等可选节点。团餐是否含在一日团里未核实；门票是否含取决于所选运营商（见菲利普岛节点候选说明）。不固化社交价格。',
        );
      }
    }
  }
}

function patchHobart(days: DayPlan[]): void {
  const d20 = dayOn(days, '2027-02-20', '霍巴特');
  const d22 = dayOn(days, '2027-02-22', '霍巴特');
  if (!d20) return;

  addOptional(
    d20,
    food('p2-din-hba-mures', 'Mures Lower Deck', 'restaurant', '霍巴特', -42.88228, 147.3340117, {
      address: 'Victoria Dock / Davey Street, Hobart',
      tips: [
        '平价水边海鲜：fish & chips、海鲜巧达、咖喱扇贝派。',
        '社交口径每天 08:00–21:00，全年无休。',
        `${SOCIAL}。`,
      ],
      cost_quotes: [quote('海鲜（未核实）', 'AUD', '社交价格未核实')],
      place_id: 'osm:mures-lower-deck',
    }),
    'd20270218-n6',
    'e-p2-din-hba-mures',
    '可选：水边公寓到 Mures Lower Deck',
  );

  if (d22) {
    addOptional(
      d22,
      food('p2-din-hba-lark', 'Lark Distillery', 'restaurant', '霍巴特', -42.8829257, 147.3320212, {
        address: '14 Davey Street, Hobart',
        tips: [
          '威士忌 / 小食。社交：周五/周六 10:30–23:00，周日–周四 10:30–19:00；周五现场乐队线索。',
          `${SOCIAL}。`,
        ],
        cost_quotes: [quote('酒厂小食（未核实）', 'AUD', '社交价格未核实')],
        place_id: 'osm:node:29170920',
      }),
      'd20270220-n1',
      'e-p2-din-hba-lark',
      '可选：公寓到 Lark Distillery',
    );

    addOptional(
      d22,
      food('p2-din-hba-admiral', 'Drunken Admiral', 'restaurant', '霍巴特', -42.8811591, 147.3349313, {
        address: 'Hunter Street / IXL Courtyard, Hobart（Salamanca 一带）',
        tips: [
          '海盗主题海鲜。热门时段建议早到。',
          `${SOCIAL}：人均约 AUD$60–70。`,
        ],
        cost_quotes: [quote('海鲜餐（未核实）', 'AUD', '社交人均约 A$60–70；未核实')],
        place_id: 'osm:drunken-admiral',
      }),
      'd20270220-n1',
      'e-p2-din-hba-admiral',
      '可选：公寓到 Drunken Admiral',
    );
  }
}

function patchQueenstown(days: DayPlan[]): void {
  const dTown = dayOn(days, '2027-03-02', '皇后镇');
  if (!dTown) return;

  const anchor =
    dTown.nodes.find((n) => n.id === 'p0302-pine')?.id ??
    dTown.nodes.find((n) => n.category === 'hotel')?.id ??
    dTown.nodes[0]?.id;
  if (!anchor) return;

  addOptional(
    dTown,
    food('p2-din-zqn-ferg', 'Fergburger', 'restaurant', '皇后镇', -45.0317416, 168.6594621, {
      address: '42 Shotover Street, Queenstown',
      tips: [
        '汉堡。社交 07:00–次日 02:30；避开正午高峰；有豆腐汉堡备选。',
        `${SOCIAL}。`,
      ],
      cost_quotes: [quote('汉堡（未核实）', 'NZD', '社交价格未核实')],
      place_id: 'osm:node:336415647',
    }),
    anchor,
    'e-p2-din-zqn-ferg',
    '可选：到 Fergburger',
  );

  addOptional(
    dTown,
    food('p2-din-zqn-pata', 'Patagonia Chocolates', 'snack', '皇后镇', -45.0327078, 168.6601383, {
      address: 'Rees Street, Queenstown',
      tips: [
        '热巧克力 / 手工冰淇淋。社交 09:00–22:00。',
        `${SOCIAL}：约 ¥88。瓦纳卡分店可作空档备注，未另建节点。`,
      ],
      cost_quotes: [quote('巧克力/冰淇淋（未核实）', 'NZD', '社交约 ¥88；未核实')],
      place_id: 'osm:patagonia-qtn',
    }),
    anchor,
    'e-p2-din-zqn-pata',
    '可选：到 Patagonia Chocolates',
  );
}

function dedupeDiningTips(days: DayPlan[]): void {
  for (const day of days) {
    for (const node of day.nodes) {
      const tips = node.tips ?? [];
      const dining = tips.filter((t) => t.includes('餐饮候选') || t.includes('餐饮：'));
      if (dining.length <= 1) continue;
      const preferred =
        dining.find((t) => t.includes('两人版另加')) ??
        dining.find((t) => t.includes('已建可选节点')) ??
        dining[dining.length - 1];
      node.tips = [...tips.filter((t) => !(t.includes('餐饮候选') || t.includes('餐饮：'))), preferred];
    }
  }
}

/** 在两人版 AU/NZ 改写之后挂上餐饮可选节点。 */
export function applyPairDining(itinerary: Itinerary): void {
  const days = itinerary.days;
  patchHongKong(days);
  patchCairns(days);
  patchSydney(days);
  patchMelbourne(days);
  patchHobart(days);
  patchQueenstown(days);
  dedupeDiningTips(days);
}
