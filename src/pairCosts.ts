import type { CostQuote, Itinerary, TripNode } from './types';

/**
 * 两人版开销：只在 seedDoc(2) 末尾调用，不改 anzTrip.json / seedDoc(4)。
 * - 按人计价：人均不变，两人合计 = 人均 × 2。
 * - 住宿若是旧四人报价按晚分摊：数字不动，标明沿用旧四人报价、两人价未重查。
 * - 买一个再平分的纪念品：整单价不变，人均按 2 人平分。
 * - 一辆车的油费：整车价不变，人均按 2 人平分。
 */

const LEGACY_STAY = '沿用旧四人报价，两人价未重查';

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function isLegacyFourStay(node: TripNode, quote: CostQuote): boolean {
  return node.category === 'hotel' && /4 人|四人/.test(quote.note ?? '') && /公寓|酒店|住宿/.test(quote.item);
}

function fixQuote(node: TripNode, quote: CostQuote): void {
  if (quote.per_person == null || quote.party == null) return;

  if (quote.item.includes('袋鼠蛋蛋零钱包')) {
    const unit = quote.party;
    quote.per_person = unit / 2;
    quote.note = `Australia the Gift 商品页 2026-10-20 标价 ${unit} 澳元一个，整单价不变；两人版按买一个、2 人平分，人均 ${quote.per_person} 澳元。网上当天缺货，店内库存未核。`;
    if (node.cost_label) node.cost_label = `袋鼠蛋蛋零钱包一个 ${unit} 澳元，两人平分人均 ${quote.per_person} 澳元`;
    return;
  }

  if (isLegacyFourStay(node, quote)) {
    if (!(quote.note ?? '').includes(LEGACY_STAY)) {
      quote.note = `${LEGACY_STAY}。${quote.note ?? ''}`.trim();
    }
    if (node.cost_label && /公寓|酒店|住宿/.test(node.cost_label) && !node.cost_label.includes(LEGACY_STAY)) {
      node.cost_label = `${node.cost_label}（${LEGACY_STAY}）`;
    }
    return;
  }

  if (quote.per_person !== 0 && Math.abs(quote.party - quote.per_person * 4) < 0.01) {
    quote.party = round2(quote.per_person * 2);
    const tag = `两人版合计按人均 × 2 = ${quote.party} ${quote.currency}；人均单价沿用原值。`;
    if (!(quote.note ?? '').includes('两人版合计按人均')) {
      quote.note = quote.note ? `${quote.note} ${tag}` : tag;
    }
  }
}

function fixTips(node: TripNode): void {
  if (!node.tips) return;
  node.tips = node.tips.map((tip) => {
    let next = tip;
    // 按人计价的“4 人 X”改写成两人合计，保留人均。
    next = next.replace(/4 人 (\d+(?:\.\d+)?) 元，人均 (\d+(?:\.\d+)?) 元/g, (_m, _four, per) => {
      const two = round2(Number(per) * 2);
      return `两人合计 ${two} 元，人均 ${per} 元（原四人合计仅四人版使用）`;
    });
    next = next.replace(/4 人 (11000|5524) 元。/g, (_m, four) => {
      const two = round2(Number(four) / 2);
      return `两人合计 ${two} 元（原四人合计 ${four} 元，按人均 × 2）。`;
    });
    next = next.replace(/^4 人 (\d+(?:\.\d+)?) 元。/, (_m, four) => {
      const two = round2(Number(four) / 2);
      return `两人合计 ${two} 元（原四人合计 ${four} 元，按人均 × 2）。`;
    });
    next = next.replace(/同一钟点澳航也有一班，4 人 3527 元，不选。/, '同一钟点澳航也有一班，人均更高，不选。');
    return next;
  });
}

export function applyPairCosts(itinerary: Itinerary): void {
  for (const day of itinerary.days) {
    for (const node of day.nodes) {
      for (const quote of node.cost_quotes ?? []) fixQuote(node, quote);
      fixTips(node);
    }
  }

  for (const extra of itinerary.meta.expense_extras ?? []) {
    if (extra.item === '油费') {
      // 两人版新西兰自驾边（取车后）OSRM 里程重算：2/27 8.4 + 2/27 晚吉布斯顿往返 66.8 + 2/28 晚吉布斯顿往返 66.8 + 3/1 194.2 + 3/2 111.8 = 448.0 km。
      // 单价沿用四人基线口径：103.76 纽元 / 555.9 km，再按原备注汇率 3.7575 折人民币后取整。
      const km = 448.0;
      const nzd = round2((103.76 / 555.9) * km);
      const cny = Math.round(nzd * 3.7575);
      extra.currency = 'CNY';
      extra.party = cny;
      extra.per_person = round2(cny / 2);
      extra.in_total = true;
      extra.note =
        `两人版按现有路线边重算：一辆车 ${km} 公里。2 月 27 日取车后回松木 8.4，2 月 27 日晚吉布斯顿往返 66.8，2 月 28 日晚吉布斯顿往返 66.8，3 月 1 日 194.2，3 月 2 日还车前 111.8。` +
        `${nzd} 纽元按 3.7575 折成 ${cny} 元。里程来源 pairNz 自驾边 OSRM 米数（2026-12-05）；取车前打车去 Apex、还车后打车回松木不计油费。` +
        `两人平分人均 ${extra.per_person} 元。旧四人版 555.9 公里 / 390 元仅四人基线使用。`;
    }
  }
}
