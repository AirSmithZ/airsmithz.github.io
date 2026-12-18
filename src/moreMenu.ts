import { GUIDES, type GuideId } from './guides';
import type { PrepKind } from './prep';
import type { TripId } from './types';

export interface MoreEntry {
  kind: 'prep' | 'guide';
  id: PrepKind | GuideId;
  title: string;
  note: string;
  testId: string;
}

/** 更多里的资料按行程分开。法国意大利这一趟没有签证、待办这些准备内容。 */
export function moreEntries(trip: TripId): MoreEntry[] {
  if (trip !== 'anz') return [];
  const prep: MoreEntry[] = [
    { kind: 'prep', id: 'todo', title: '待办事项', note: '护照、签证、订票、取车，可勾选', testId: 'open-todo' },
    { kind: 'prep', id: 'note', title: '参考信息', note: '断点、路上、电话和天气', testId: 'open-notes' },
    { kind: 'prep', id: 'pack', title: '携带物品', note: '要带的，以及不要塞进行李的', testId: 'open-pack' },
    { kind: 'prep', id: 'app', title: '要装的 App', note: '地图、翻译、公交、叫车和餐厅', testId: 'open-apps' },
  ];
  const guides: MoreEntry[] = GUIDES.map((guide) => ({
    kind: 'guide',
    id: guide.id,
    title: guide.title,
    note: guide.menuNote,
    testId: `open-guide-${guide.id}`,
  }));
  return [prep[0], ...guides, ...prep.slice(1)];
}
