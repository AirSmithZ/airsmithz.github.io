import type { DayPlan, Itinerary, TripEdge, TripNode, CostQuote, QuoteCurrency } from './types';
import roads from './data/pairDiningRoads.json';

/**
 * 两人版餐饮补充（t80）：收藏/全网笔记里可行且尚未入库的餐厅。
 * 仅 seedDoc(2) 经 applyPairDiningMore 调用；不改 anzTrip.json。
 * CostQuote 一律 in_total:false；金额只写在节点上。
 */

const roadOf = roads as unknown as Record<string, {
  profile: 'foot' | 'driving';
  distance_meters: number;
  duration_seconds: number;
  geometry: [number, number][];
  source: string;
}>;

const SOCIAL = '收藏笔记口径，未核实';

function quote(item: string, currency: QuoteCurrency, note: string): CostQuote {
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

function hotelAnchor(day: DayPlan, preferred?: string[]): string | undefined {
  if (preferred) {
    for (const id of preferred) {
      if (day.nodes.some((n) => n.id === id)) return id;
    }
  }
  return (
    day.nodes.find((n) => n.category === 'hotel' && !n.is_optional)?.id ??
    day.nodes.find((n) => n.category === 'hotel')?.id ??
    day.nodes[0]?.id
  );
}

function patchCairnsMore(days: DayPlan[]): void {
  const d10 = dayOn(days, '2027-02-10', '凯恩斯');
  const d11 = dayOn(days, '2027-02-11', '凯恩斯');
  const d12 = dayOn(days, '2027-02-12', '凯恩斯');
  if (!d10) return;
  const a10 = hotelAnchor(d10, ['d20270210-n6']);
  if (!a10) return;

  addOptional(
    d10,
    food('p2-din-cns-waterbar', 'Waterbar & Grill', 'restaurant', '凯恩斯', -16.9191332, 145.7806003, {
      name_en: 'Waterbar & Grill',
      address: '1 Pier Point Rd, Cairns City QLD 4870（官网）',
      tips: [
        '类型：牛排 + 本地海鲜；滨海看日落位置好。',
        '官网每晚 17:30 起；建议预订。挂在抵达当晚，不占 2/12 兰纳泰。',
        `${SOCIAL}：人均约 A$60–90；未核实。`,
        '坐标：Nominatim 同址 1 Pier Point Road 门牌点（Caffe Suprimo）；Waterbar 官网同址。',
      ],
      cost_quotes: [quote('牛排海鲜（未核实）', 'AUD', '社交人均约 A$60–90；未核实')],
      coord_confidence: 'medium',
      coord_source: 'Nominatim 2026-12-17 node 4742617321 @ 1 Pier Point Road；官网核对',
      place_id: 'osm:node:4742617321',
    }),
    a10,
    'e-p2-din-cns-waterbar',
    '可选：公寓到码头 Waterbar & Grill',
  );

  addOptional(
    d10,
    food('p2-din-cns-dundees', "Dundee's on the Waterfront", 'restaurant', '凯恩斯', -16.9221184, 145.780818, {
      name_en: "Dundee's on the Waterfront",
      address: '1 Marlin Parade, Cairns City QLD 4870（官网；Harbourlights 一楼）',
      tips: [
        '类型：水边餐厅；推荐袋鼠肉排、鳄鱼肉串等野味入门。',
        '官网每天营业；建议订位（与部分笔记「无需预订」不一致）。',
        `${SOCIAL}：人均约 A$40–70；未核实。`,
      ],
      cost_quotes: [quote('野味/海鲜（未核实）', 'AUD', '社交人均约 A$40–70；未核实')],
      place_id: 'osm:node:4821657554',
      coord_source: "Nominatim 2026-12-17 POI Dundee's node 4821657554；官网核对",
    }),
    a10,
    'e-p2-din-cns-dundees',
    "可选：公寓到 Dundee's（出海码头旁）",
  );

  if (d11) {
    const a11 = hotelAnchor(d11, ['d20270211-n5', 'd20270211-n1']);
    if (a11) {
      addOptional(
        d11,
        food('p2-din-cns-thafish', 'Tha Fish', 'restaurant', '凯恩斯', -16.9204446, 145.7799607, {
          name_en: 'Tha Fish',
          address: 'Pier Shopping Centre G7b, Pier Point Rd, Cairns City QLD 4870（官网）',
          tips: [
            '类型：海鲜餐吧；炸鱼薯条、生蚝。出海回来轻松吃。',
            '官网：周三至周一 11:30 起；周二休息。2/11 周四可去。',
            `${SOCIAL}：人均约 A$30–50；未核实。`,
            '坐标：Nominatim Pier Point Road（与 Prawn Star 同路段）；铺位未单独入库。',
          ],
          cost_quotes: [quote('海鲜餐吧（未核实）', 'AUD', '社交人均约 A$30–50；未核实')],
          coord_confidence: 'medium',
          coord_source: 'Nominatim 2026-12-17 Pier Point Road way 621876219；官网 Pier Shopping G7b',
        }),
        a11,
        'e-p2-din-cns-thafish',
        '可选：出海回城后到码头 Tha Fish',
      );
    }
  }

  if (d12) {
    const a12 = hotelAnchor(d12, ['d20270212-n1']);
    if (a12) {
      addOptional(
        d12,
        food('p2-din-cns-muddys', "Muddy's Cafe", 'snack', '凯恩斯', -16.9146864, 145.7724974, {
          name_en: "Muddy's Cafe",
          address: '174 Esplanade, Cairns City QLD 4870',
          tips: [
            '类型：海滩边早餐咖啡简餐。挂在 2/12 早上（2/11 出海较早）。',
            '无需预订。',
            `${SOCIAL}：人均约 A$15–25；未核实。`,
          ],
          cost_quotes: [quote('早餐简餐（未核实）', 'AUD', '社交人均约 A$15–25；未核实')],
          place_id: 'osm:way:304924171',
          coord_source: "Nominatim 2026-12-17 POI Muddy's Cafe way 304924171",
        }),
        a12,
        'e-p2-din-cns-muddys',
        "可选：市区日早上 Muddy's Cafe 早餐",
      );
    }
  }
}

function patchSydneyMore(days: DayPlan[]): void {
  const d14 = dayOn(days, '2027-02-14', '悉尼');
  const d15 = dayOn(days, '2027-02-15', '悉尼');
  const d16 = dayOn(days, '2027-02-16', '悉尼');

  if (d14) {
    const a14 = hotelAnchor(d14, ['d20270214-n6']);
    if (a14) {
      addOptional(
        d14,
        food('p2-din-syd-porcine', 'Porcine', 'restaurant', '悉尼', -33.8850454, 151.2276525, {
          name_en: 'Porcine',
          address: '268 Oxford Street, Paddington NSW 2021（官网）',
          tips: [
            '类型：餐酒馆；手工意面、猪肉料理。在 Paddington，不在 Surry Hills。',
            '有条件：公开信息午餐多在周五至周日、晚餐多在周四至周六。悉尼停留为日/一/二，仅 2/14 周日午餐可能赶上；当天 10:40 才到，时间紧。建议预订。',
            `${SOCIAL}：人均约 A$70–110；未核实。`,
          ],
          cost_quotes: [quote('餐酒馆（未核实）', 'AUD', '社交人均约 A$70–110；未核实')],
          coord_confidence: 'medium',
          coord_source: 'Nominatim 2026-12-17 268 Oxford Street way 625052592；官网核对',
        }),
        a14,
        'e-p2-din-syd-porcine',
        '可选（有条件）：周日午餐到 Paddington Porcine',
        'taxi',
      );
    }
  }

  if (d15) {
    const a15 = hotelAnchor(d15, ['d20270215-n1']);
    if (a15) {
      addOptional(
        d15,
        food('p2-din-syd-seans', "Sean's Bondi", 'restaurant', '悉尼', -33.8896096, 151.2834134, {
          name_en: "Sean's",
          address: '270 Campbell Parade, North Bondi NSW 2026（官网）',
          tips: [
            '类型：邦迪海滩边澳式餐厅。Bondi 步道走完可去。',
            '有条件：官网晚餐每天 18:00 起；午餐仅周五至周日。2/15 周一无午餐；当晚已排 Porteno，此为备选。',
            `${SOCIAL}：人均约 A$60–100；官网亦有套餐价线索，未核实。建议预订。`,
            '坐标：Nominatim 匹配 North Bondi 段 Campbell Parade（门牌 270 未单独入库）。',
          ],
          cost_quotes: [quote('澳式正餐（未核实）', 'AUD', '社交人均约 A$60–100；未核实')],
          coord_confidence: 'medium',
          coord_source: 'Nominatim 2026-12-17 Campbell Parade North Bondi way 880535739；官网 270 Campbell Parade',
        }),
        a15,
        'e-p2-din-syd-seans',
        "可选（有条件）：邦迪 Sean's（周一无午餐；晚饭已有 Porteno）",
        'taxi',
      );
    }
  }

  if (d16) {
    const a16 = hotelAnchor(d16, ['p2-syd3-hotel', 'p2-syd3-back']);
    if (a16) {
      addOptional(
        d16,
        food('p2-din-syd-pellegrino', 'Pellegrino 2000', 'restaurant', '悉尼', -33.8799885, 151.209894, {
          name_en: 'Pellegrino 2000',
          address: '80 Campbell Street, Surry Hills NSW 2010',
          tips: [
            '类型：Surry Hills 意式餐酒馆；手工意面、猪肉料理。',
            "挂在 2/16 晚上（2/14 Bar Totti's、2/15 Porteno 已排）。建议提前一两天订。",
            `${SOCIAL}：人均约 A$70–110；未核实。`,
          ],
          cost_quotes: [quote('意式餐酒馆（未核实）', 'AUD', '社交人均约 A$70–110；未核实')],
          place_id: 'osm:way:556211484',
          coord_source: 'Nominatim 2026-12-17 POI Pellegrino 2000 way 556211484',
        }),
        a16,
        'e-p2-din-syd-pellegrino',
        '可选：公寓到 Surry Hills Pellegrino 2000',
        'taxi',
      );
    }
  }
}

function patchMelbourneMore(days: DayPlan[]): void {
  const d17 = dayOn(days, '2027-02-17', '墨尔本');
  const d20 = dayOn(days, '2027-02-20', '墨尔本');

  if (d17) {
    const a17 = hotelAnchor(d17, ['d20270216-n3']);
    if (a17) {
      addOptional(
        d17,
        food('p2-din-mel-lune', 'Lune Croissanterie（Collins Street）', 'snack', '墨尔本', -37.8155697, 144.9691638, {
          name_en: 'Lune Croissanterie CBD',
          address: 'Shop 16, 161 Collins Street（经 Russell Street 入口），Melbourne VIC 3000（官网）',
          tips: [
            '类型：可颂专门店。约 A$8–15/个（社交，未核实）。',
            '无需预订，开门前后排队；工作日早去通常较快。挂在抵达墨尔本当天下午。',
            '官网：周一至周五约 7:30–17:00 或售罄；周末约 8:00–17:00 或售罄。',
          ],
          cost_quotes: [quote('可颂（未核实）', 'AUD', '社交约 A$8–15/个；未核实')],
          place_id: 'osm:node:6316826994',
          coord_source: 'Nominatim 2026-12-17 POI Lune node 6316826994 @ 161 Collins Street；官网核对',
        }),
        a17,
        'e-p2-din-mel-lune',
        '可选：公寓到 Lune Collins Street',
      );

      addOptional(
        d17,
        food('p2-din-mel-supernormal', 'Supernormal', 'restaurant', '墨尔本', -37.8159587, 144.968326, {
          name_en: 'Supernormal',
          address: '180 Flinders Lane, Melbourne VIC 3000',
          tips: [
            '类型：日澳融合。与当晚 Palermo 并列备选，不挤掉已排正餐。',
            '建议预订。',
            `${SOCIAL}：人均约 A$50–90；未核实。`,
          ],
          cost_quotes: [quote('日澳融合（未核实）', 'AUD', '社交人均约 A$50–90；未核实')],
          place_id: 'osm:node:4162603500',
          coord_source: 'Nominatim 2026-12-17 POI Supernormal node 4162603500',
        }),
        a17,
        'e-p2-din-mel-supernormal',
        '可选：公寓到 Supernormal（备选正餐）',
      );
    }
  }

  if (d20) {
    const a20 = hotelAnchor(d20, ['p2-melcw-hotel']);
    if (a20) {
      addOptional(
        d20,
        food('p2-din-mel-qvm', '女皇市场小吃档口', 'snack', '墨尔本', -37.8073881, 144.9573918, {
          name_en: 'Queen Victoria Market food stalls',
          address: 'Queen Victoria Market（市场内多档口；不含已单列的 The Borek Shop）',
          tips: [
            '类型：市集小吃。American Doughnut Kitchen 现炸甜甜圈、德式香肠、青口等；Borek 已在 2/19 单列，这里不重复。',
            '市场周二/周四 06:00–15:00，周五 06:00–17:00，周六 06:00–16:00，周日 09:00–16:00；周一、周三闭市。2/20 周六可去，与巷弄 City walk 同日。',
            `${SOCIAL}：档口人均约 A$10–20；未核实。`,
          ],
          cost_quotes: [quote('市集小吃（未核实）', 'AUD', '社交档口人均约 A$10–20；未核实')],
          coord_confidence: 'medium',
          coord_source: 'Nominatim 2026-12-17 Queen Victoria Market way 113434071；档口在市场内',
        }),
        a20,
        'e-p2-din-mel-qvm',
        '可选：City walk 日到女皇市场小吃档口',
      );

      addOptional(
        d20,
        food('p2-din-mel-chinchin', 'Chin Chin', 'restaurant', '墨尔本', -37.8155839, 144.9703425, {
          name_en: 'Chin Chin',
          address: '125 Flinders Lane, Melbourne VIC 3000（官网）',
          tips: [
            '类型：东南亚风。部分时段不接受预订需排队，其余建议订位。',
            `${SOCIAL}：人均约 A$50–90；未核实。`,
          ],
          cost_quotes: [quote('东南亚餐（未核实）', 'AUD', '社交人均约 A$50–90；未核实')],
          place_id: 'osm:node:5180978121',
          coord_source: 'Nominatim 2026-12-17 POI Chin Chin node 5180978121；官网核对',
        }),
        a20,
        'e-p2-din-mel-chinchin',
        '可选：公寓到 Chin Chin',
      );

      addOptional(
        d20,
        food('p2-din-mel-leehofook', 'Lee Ho Fook', 'restaurant', '墨尔本', -37.8155338, 144.9713495, {
          name_en: 'Lee Ho Fook',
          address: '11-15 Duckboard Place, Melbourne VIC 3000',
          tips: [
            '类型：现代中餐。只做晚餐；周日休息。2/20 周六可去。建议预订。',
            `${SOCIAL}：人均约 A$50–90；未核实。`,
          ],
          cost_quotes: [quote('现代中餐（未核实）', 'AUD', '社交人均约 A$50–90；未核实')],
          place_id: 'osm:node:12882669111',
          coord_source: 'Nominatim 2026-12-17 POI Lee Ho Fook node 12882669111',
        }),
        a20,
        'e-p2-din-mel-leehofook',
        '可选：公寓到 Lee Ho Fook 晚餐',
      );
    }
  }
}

function patchHobartMore(days: DayPlan[]): void {
  const d21 = dayOn(days, '2027-02-21', '霍巴特');
  const d23 = dayOn(days, '2027-02-23', '霍巴特');
  const d24 = dayOn(days, '2027-02-24', '霍巴特');

  if (d21) {
    const a21 = hotelAnchor(d21, ['d20270218-n6']);
    if (a21) {
      addOptional(
        d21,
        food('p2-din-hba-jackman', 'Jackman & McRoss（Battery Point）', 'snack', '霍巴特', -42.8896749, 147.3334327, {
          name_en: 'Jackman and McRoss Battery Point',
          address: '57 Hampden Rd, Battery Point TAS 7004（官网）',
          tips: [
            '类型：塔州名烘焙；派、可颂、蛋糕。早餐/下午茶。',
            '官网 Battery Point：周一至周六 7:00–17:00，周日 7:00–16:00。抵达周日下午可去。无需预订，热门时段可能没座。',
            `${SOCIAL}：人均约 A$10–25；未核实。`,
          ],
          cost_quotes: [quote('烘焙（未核实）', 'AUD', '社交人均约 A$10–25；未核实')],
          place_id: 'osm:node:797244500',
          coord_source: 'Nominatim 2026-12-17 POI Jackman and McRoss node 797244500；官网核对',
        }),
        a21,
        'e-p2-din-hba-jackman',
        '可选：水边公寓到 Battery Point Jackman & McRoss',
      );
    }
  }

  if (d23) {
    const a23 = hotelAnchor(d23, ['d20270220-n1']);
    if (a23) {
      addOptional(
        d23,
        food('p2-din-hba-daci', 'Daci & Daci（Murray Street）', 'snack', '霍巴特', -42.8846815, 147.3304797, {
          name_en: 'Daci & Daci Bakers',
          address: '11 Murray St, Hobart TAS 7000（官网）',
          tips: [
            '类型：塔州名烘焙；派、可颂、蛋糕。',
            '无需预订；热门时段可能没座。',
            `${SOCIAL}：人均约 A$10–25；未核实。`,
          ],
          cost_quotes: [quote('烘焙（未核实）', 'AUD', '社交人均约 A$10–25；未核实')],
          place_id: 'osm:node:3905829208',
          coord_source: 'Nominatim 2026-12-17 POI Daci & Daci node 3905829208；官网核对',
        }),
        a23,
        'e-p2-din-hba-daci',
        '可选：公寓到 Murray Street Daci & Daci',
      );

      addOptional(
        d23,
        food('p2-din-hba-mewah', 'Me Wah Restaurant', 'restaurant', '霍巴特', -42.8948161, 147.3279321, {
          name_en: 'Me Wah',
          address: '16 Magnet Court, Sandy Bay TAS 7005（官网）',
          tips: [
            '类型：高档粤菜 / 海鲜。中餐兜底首选。',
            '在 Sandy Bay，不在码头边；建议预订，周末更要订。此前核对周一休息，2/23 周二可去。',
            `${SOCIAL}：人均约 A$60–100；未核实。`,
          ],
          cost_quotes: [quote('粤菜（未核实）', 'AUD', '社交人均约 A$60–100；未核实')],
          place_id: 'osm:node:2375805185',
          coord_source: 'Nominatim 2026-12-17 POI Me Wah node 2375805185；官网核对',
        }),
        a23,
        'e-p2-din-hba-mewah',
        '可选：公寓到 Sandy Bay Me Wah',
        'taxi',
      );
    }
  }

  if (d24) {
    const a24 = hotelAnchor(d24, ['p0224-stay']);
    if (a24) {
      addOptional(
        d24,
        food('p2-din-hba-ranita', 'Ranita Ramen', 'restaurant', '霍巴特', -42.8848063, 147.3233299, {
          name_en: 'Ranita Ramen',
          address: '206 Liverpool Street, Hobart TAS 7000（Urban List）',
          tips: [
            '类型：仅 9 座拉面馆；只做周二至周五午餐；仅 walk-in，不接预订。',
            '2/24 周三午餐可去；去早去晚碰运气。',
            `${SOCIAL}：人均约 A$20–30；未核实。`,
            '坐标：Nominatim 匹配 Hobart CBD 段 Liverpool Street（门牌 206 未单独入库）。',
          ],
          cost_quotes: [quote('拉面（未核实）', 'AUD', '社交人均约 A$20–30；未核实')],
          coord_confidence: 'medium',
          coord_source: 'Nominatim 2026-12-17 Liverpool Street CBD way 671191130；Urban List 地址 206 Liverpool St',
        }),
        a24,
        'e-p2-din-hba-ranita',
        '可选：公寓到 Ranita Ramen 午餐',
      );
    }
  }
}

function patchQueenstownMore(days: DayPlan[]): void {
  const d27 = dayOn(days, '2027-02-27', '皇后镇');
  const d28 = dayOn(days, '2027-02-28', '皇后镇');
  // 3 月 1 日地区已改为瓦纳卡（用户 2026-12-17）；只按日期找，避免漏掉箭镇餐饮。
  const d01 = dayOn(days, '2027-03-01');

  const steamerLat = -45.0332545;
  const steamerLng = 168.6577993;
  const steamerSrc =
    'Nominatim 2026-12-17 Steamer Wharf way 1289605199；Steamer Wharf 官网 88 Beach Street 码头综合体';

  if (d27) {
    const a27 = hotelAnchor(d27, ['p0302-pine']);
    if (a27) {
      addOptional(
        d27,
        food('p2-din-zqn-fergbaker', 'Fergbaker', 'snack', '皇后镇', -45.0316966, 168.6595491, {
          name_en: 'Fergbaker',
          address: '40 Shotover Street, Queenstown（官网；Fergburger 隔壁）',
          tips: [
            '类型：烘焙；烤奶酪面包、蛋挞。可与已有 Fergburger 一起打卡。',
            '官网：每天 6:00–次日 2:00。完全不用预约。笔记称热门款下午易售罄，官网未写。',
            `${SOCIAL}。`,
          ],
          cost_quotes: [quote('烘焙（未核实）', 'NZD', '社交价格未核实')],
          place_id: 'osm:node:5616393594',
          coord_source: 'Nominatim 2026-12-17 40 Shotover Street node 5616393594；官网核对',
        }),
        a27,
        'e-p2-din-zqn-fergbaker',
        '可选：到 Fergbaker（Fergburger 隔壁）',
      );

      addOptional(
        d27,
        food('p2-din-zqn-cow', 'The Cow', 'restaurant', '皇后镇', -45.0322792, 168.6604257, {
          name_en: 'The Cow Pizza and Spaghetti House',
          address: 'Cow Lane, Queenstown 9300（官网）',
          tips: [
            '类型：石窑披萨；Bib Gourmand。不接受预订，必排队；开门前到最稳。',
            '官网：每天中午至 23:00。',
            `${SOCIAL}：人均约 NZ$25–40；未核实。`,
          ],
          cost_quotes: [quote('披萨（未核实）', 'NZD', '社交人均约 NZ$25–40；未核实')],
          place_id: 'osm:node:11077828805',
          coord_source: 'Nominatim 2026-12-17 POI The Cow node 11077828805；官网 Cow Lane',
        }),
        a27,
        'e-p2-din-zqn-cow',
        '可选：到 The Cow 披萨',
      );

      addOptional(
        d27,
        food('p2-din-zqn-vudu', 'Vudu Cafe', 'snack', '皇后镇', -45.0324107, 168.6597185, {
          name_en: 'Vudu Cafe & Larder',
          address: '16 Rees St, Queenstown 9300（官网）',
          tips: [
            '类型：早午餐 / 甜品。9 点后易排队；赶 9 点前更稳。',
            '官网：每天 7:30–15:30。',
            `${SOCIAL}：人均约 NZ$15–40；未核实。`,
          ],
          cost_quotes: [quote('早午餐（未核实）', 'NZD', '社交人均约 NZ$15–40；未核实')],
          coord_confidence: 'medium',
          coord_source: 'Nominatim 2026-12-17 16 Rees Street node 14426217744；官网核对',
        }),
        a27,
        'e-p2-din-zqn-vudu',
        '可选：到 Vudu Cafe',
      );

      addOptional(
        d27,
        food('p2-din-zqn-jervois', 'Jervois Steak House', 'restaurant', '皇后镇', -45.0311521, 168.6590117, {
          name_en: 'Jervois Steak House Queenstown',
          address: 'Sofitel Complex, 8 Duke Street；入口在 Brecon Street（官网）',
          tips: [
            '类型：牛排；米其林指南入选（非星级）。需提前订。',
            '官网皇后镇店：每天 16:30 起。只适合晚餐；落地当晚与 3/3 离境赶不上。',
            `${SOCIAL}：人均约 NZ$60+；未核实。`,
          ],
          cost_quotes: [quote('牛排（未核实）', 'NZD', '社交人均约 NZ$60+；未核实')],
          place_id: 'osm:node:4076277417',
          coord_source: 'Nominatim 2026-12-17 Sofitel Hotel Queenstown node 4076277417；官网 Sofitel Complex',
        }),
        a27,
        'e-p2-din-zqn-jervois',
        '可选：到 Jervois Steak House 晚餐',
      );
    }
  }

  if (d28) {
    const a28 = hotelAnchor(d28, ['p2-qtcw-pine', 'p2-qtcw-steamer']);
    const steamerAnchor = d28.nodes.some((n) => n.id === 'p2-qtcw-steamer') ? 'p2-qtcw-steamer' : a28;
    if (a28 && steamerAnchor) {
      addOptional(
        d28,
        food('p2-din-zqn-oddsaint', 'Odd Saint', 'snack', '皇后镇', -45.0327854, 168.6627954, {
          name_en: 'Odd Saint',
          address: '1 Earl Street, Queenstown（Future Hospitality）',
          tips: [
            '类型：咖啡店；笔记称 2026 新西兰最佳咖啡店口径，未核实。',
            '适合白天；无需预订。',
            `${SOCIAL}：人均约 NZ$15–40；未核实。`,
          ],
          cost_quotes: [quote('咖啡（未核实）', 'NZD', '社交人均约 NZ$15–40；未核实')],
          coord_confidence: 'medium',
          coord_source: 'Nominatim 2026-12-17 1 Earl Street node 5616392107；Future 页面地址',
        }),
        a28,
        'e-p2-din-zqn-oddsaint',
        '可选：到 Odd Saint 咖啡',
      );

      const steamerPlaces: Array<{
        id: string;
        name: string;
        name_en: string;
        tips: string[];
        quoteItem: string;
        quoteNote: string;
        edge: string;
        label: string;
        category?: 'restaurant' | 'snack';
      }> = [
        {
          id: 'p2-din-zqn-littleblackwood',
          name: 'Little Blackwood',
          name_en: 'Little Blackwood',
          tips: [
            '类型：湖边酒吧；肉奶酪拼盘。笔记称最佳酒吧口径，未核实。',
            '地址：Steamer Wharf, 88 Beach Street。City walk 会经过码头。',
            `${SOCIAL}：人均约 NZ$15–40；未核实。`,
          ],
          quoteItem: '酒吧小食（未核实）',
          quoteNote: '社交人均约 NZ$15–40；未核实',
          edge: 'e-p2-din-zqn-littleblackwood',
          label: '可选：Steamer Wharf Little Blackwood',
          category: 'snack',
        },
        {
          id: 'p2-din-zqn-pier',
          name: 'PIER',
          name_en: 'Pier',
          tips: [
            '类型：湖景当代餐。码头页面：约 9:00 至较晚，每天营业；建议预订。',
            `${SOCIAL}：人均约 NZ$30–80；未核实。`,
          ],
          quoteItem: '湖景餐（未核实）',
          quoteNote: '社交人均约 NZ$30–80；未核实',
          edge: 'e-p2-din-zqn-pier',
          label: '可选：Steamer Wharf PIER',
        },
        {
          id: 'p2-din-zqn-finz',
          name: 'FINZ Seafood & Grill',
          name_en: 'Finz Seafood & Grill',
          tips: [
            '类型：湖景海鲜。官网：每天 12:00–22:30；建议预订。',
            `${SOCIAL}：人均约 NZ$30–80；未核实。`,
          ],
          quoteItem: '海鲜（未核实）',
          quoteNote: '社交人均约 NZ$30–80；未核实',
          edge: 'e-p2-din-zqn-finz',
          label: '可选：Steamer Wharf FINZ',
        },
        {
          id: 'p2-din-zqn-farellis',
          name: "Farelli's by Giovi",
          name_en: "Farelli's by Giovi",
          tips: [
            '类型：披萨 / 意式。Steamer Wharf 内；建议预订。营业以当天地图为准。',
            `${SOCIAL}：人均约 NZ$30–80；未核实。`,
          ],
          quoteItem: '披萨（未核实）',
          quoteNote: '社交人均约 NZ$30–80；未核实',
          edge: 'e-p2-din-zqn-farellis',
          label: "可选：Steamer Wharf Farelli's",
        },
        {
          id: 'p2-din-zqn-saigon',
          name: 'Saigon Kingdom',
          name_en: 'Saigon Kingdom Vietnamese',
          tips: [
            '类型：越南菜；河粉、越南咖啡。',
            '笔记：中午可 walk-in（可能排队），晚上建议订。码头页面地址 88 Beach Street。',
            `${SOCIAL}：人均约 NZ$30–40；未核实。`,
          ],
          quoteItem: '越南菜（未核实）',
          quoteNote: '社交人均约 NZ$30–40；未核实',
          edge: 'e-p2-din-zqn-saigon',
          label: '可选：Steamer Wharf Saigon Kingdom',
        },
        {
          id: 'p2-din-zqn-flame',
          name: 'Flame Bar & Grill',
          name_en: 'Flame Grill & Bar',
          tips: [
            '类型：烤肉；招牌蜜汁猪肋排。',
            '官网：每天 12:00–22:00，最晚订位 21:45；鼓励订位，也接受直接上门。',
            `${SOCIAL}：人均约 NZ$40–49；未核实。`,
          ],
          quoteItem: '烤肉（未核实）',
          quoteNote: '社交人均约 NZ$40–49；未核实',
          edge: 'e-p2-din-zqn-flame',
          label: '可选：Steamer Wharf Flame Bar & Grill',
        },
      ];

      for (const p of steamerPlaces) {
        addOptional(
          d28,
          food(p.id, p.name, p.category ?? 'restaurant', '皇后镇', steamerLat, steamerLng, {
            name_en: p.name_en,
            address: 'Steamer Wharf, 88 Beach Street, Queenstown 9300',
            tips: [
              ...p.tips,
              '坐标：Steamer Wharf 码头综合体（各店铺位未全部单独入库）；City walk 经过。',
            ],
            cost_quotes: [quote(p.quoteItem, 'NZD', p.quoteNote)],
            coord_confidence: 'medium',
            coord_source: steamerSrc,
            place_id: 'osm:way:1289605199',
          }),
          steamerAnchor,
          p.edge,
          p.label,
        );
      }

      addOptional(
        d28,
        food('p2-din-zqn-boatshed', 'The Boat Shed Cafe', 'snack', '皇后镇', -45.0187841, 168.7151176, {
          name_en: 'The Boat Shed Cafe & Bistro',
          address: '847 Frankton Road, Frankton Marina, Queenstown（官网）',
          tips: [
            '类型：湖边咖啡馆；拿铁、蛋糕。',
            '不在镇中心滨湖步道上，需专门开车约 10 分钟到 Frankton Marina。',
            '官网：每天 8:00–15:00；并建议预约（与部分笔记「不用预约」不一致）。',
            `${SOCIAL}。`,
          ],
          cost_quotes: [quote('湖边咖啡（未核实）', 'NZD', '社交价格未核实')],
          coord_confidence: 'medium',
          coord_source: 'Nominatim 2026-12-17 847 Frankton Road node 5391923118；官网核对',
        }),
        a28,
        'e-p2-din-zqn-boatshed',
        '可选：专门开车到 Frankton The Boat Shed Cafe',
        'taxi',
      );
    }
  }

  if (d01) {
    const arrow = d01.nodes.find((n) => n.id === 'p0303-arrow')?.id ?? hotelAnchor(d01, ['p0303-pine']);
    if (arrow) {
      addOptional(
        d01,
        food('p2-din-arrow-aosta', 'Aosta', 'restaurant', '瓦纳卡', -44.9384757, 168.831159, {
          name_en: 'Aosta',
          address: '18 Buckingham Street, Arrowtown 9302（Michelin Guide；OSM 近旁 Aosta Casa）',
          tips: [
            '类型：北意餐；手工意面。建议预订。',
            '官网：晚餐每天约 17:00–21:00；午餐周四至周日。箭镇 17:20 到，适合晚餐。',
            `${SOCIAL}。`,
            '坐标：Nominatim POI Aosta Casa @ Buckingham Street；Michelin 门牌 18 Buckingham Street。',
          ],
          cost_quotes: [quote('北意餐（未核实）', 'NZD', '社交价格未核实')],
          coord_confidence: 'medium',
          place_id: 'osm:node:10600420007',
          coord_source: 'Nominatim 2026-12-17 Aosta Casa node 10600420007；Michelin 18 Buckingham Street',
        }),
        arrow,
        'e-p2-din-arrow-aosta',
        '可选：箭镇晚餐 Aosta',
      );

      addOptional(
        d01,
        food('p2-din-arrow-cave', 'Cave', 'restaurant', '瓦纳卡', -44.9392761, 168.835471, {
          name_en: 'Cave Japanese Sake & Tapas',
          address: '40 Buckingham Street, Arrowtown 9302（官网）',
          tips: [
            '类型：日式清酒与小食。建议预订。箭镇 17:20 到，适合晚餐。',
            `${SOCIAL}。`,
            '坐标：Nominatim 匹配 Buckingham Street（门牌 40 未单独入库）。',
          ],
          cost_quotes: [quote('日式小食（未核实）', 'NZD', '社交价格未核实')],
          coord_confidence: 'medium',
          coord_source: 'Nominatim 2026-12-17 Buckingham Street Arrowtown way 1366740296；官网 40 Buckingham Street',
        }),
        arrow,
        'e-p2-din-arrow-cave',
        '可选：箭镇晚餐 Cave',
      );

      addOptional(
        d01,
        food('p2-din-arrow-pata', 'Patagonia Chocolates（箭镇）', 'snack', '瓦纳卡', -44.9382384, 168.8319882, {
          name_en: 'Patagonia Chocolates Arrowtown',
          address: '31 Ramshaw Lane, Arrowtown 9302（官网）',
          tips: [
            '类型：巧克力 / 冰淇淋。与皇后镇 Rees Street 店不是同一家。',
            '有条件：官网每天 9:00–18:00；行程约 17:20 到箭镇，只剩约 40 分钟，时间紧。',
            `${SOCIAL}。`,
          ],
          cost_quotes: [quote('巧克力/冰淇淋（未核实）', 'NZD', '社交价格未核实')],
          place_id: 'osm:node:8598741320',
          coord_source: 'Nominatim 2026-12-17 31 Ramshaw Lane node 8598741320；官网核对',
        }),
        arrow,
        'e-p2-din-arrow-pata',
        '可选（时间紧）：箭镇 Patagonia Chocolates',
      );
    }
  }
}

/** 在 applyPairDining 之后再挂补充餐厅。 */
export function applyPairDiningMore(itinerary: Itinerary): void {
  const days = itinerary.days;
  patchCairnsMore(days);
  patchSydneyMore(days);
  patchMelbourneMore(days);
  patchHobartMore(days);
  patchQueenstownMore(days);
}
