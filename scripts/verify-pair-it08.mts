import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { seedDoc } from '../src/trip.ts';

const baseline = JSON.parse(readFileSync(new URL('../src/data/anzTrip.json', import.meta.url), 'utf8'));
const four = seedDoc(4);
const two = seedDoc(2);

function daySummary(doc: ReturnType<typeof seedDoc>) {
  return doc.itinerary.days.map((d) => ({
    i: d.day_index,
    date: d.date,
    wd: d.weekday,
    region: d.region,
    label: d.label,
    nodes: d.nodes.length,
    ids: d.nodes.map((n) => n.id),
  }));
}

function allIds(doc: ReturnType<typeof seedDoc>) {
  const nodeIds = new Set<string>();
  const edgeEnds: Array<{ id: string; from: string; to: string; where: string }> = [];
  for (const day of doc.itinerary.days) {
    for (const n of day.nodes) nodeIds.add(n.id);
    for (const e of day.edges) edgeEnds.push({ id: e.id, from: e.from, to: e.to, where: day.date });
  }
  for (const e of doc.itinerary.cross_day_edges ?? []) {
    edgeEnds.push({ id: e.id, from: e.from, to: e.to, where: 'cross' });
  }
  const dangling = edgeEnds.filter((e) => !nodeIds.has(e.from) || !nodeIds.has(e.to));
  return { nodeIds, dangling, edgeCount: edgeEnds.length };
}

const fourDates = four.itinerary.days.map((d) => d.date + '|' + d.label);
const baseDates = baseline.itinerary.days.map((d: any) => d.date + '|' + d.label);
const fourSame = JSON.stringify(fourDates) === JSON.stringify(baseDates);
const fourNodeCount = four.itinerary.days.reduce((n, d) => n + d.nodes.length, 0);
const baseNodeCount = baseline.itinerary.days.reduce((n: number, d: any) => n + d.nodes.length, 0);

const twoInfo = allIds(two);
const fourInfo = allIds(four);

const dunedin = [...twoInfo.nodeIds].filter((id) => /dunedin|octagon|penguin|但尼丁/i.test(id) || id.includes('p0302-penguin'));
const dunedinNames = two.itinerary.days.flatMap((d) => d.nodes.filter((n) => /但尼丁|Octagon|蓝企鹅/i.test(n.name + (n.region ?? ''))).map((n) => n.id + ':' + n.name));

console.log(JSON.stringify({
  fourSameAsBaselineDates: fourSame,
  fourNodeCount,
  baseNodeCount,
  fourTravelers: four.travelers,
  twoTravelers: two.travelers,
  twoDays: two.itinerary.days.length,
  fourDays: four.itinerary.days.length,
  twoDangling: twoInfo.dangling,
  fourDangling: fourInfo.dangling,
  dunedinIds: dunedin,
  dunedinNames,
  twoDayList: daySummary(two),
}, null, 2));
