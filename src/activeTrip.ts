import type { TripId } from './types';

/** 当前打开的是哪一趟。天气和摄像头按这个切换，在界面画出之前由 store 写好。 */
let current: TripId = 'anz';

export function activeTrip(): TripId {
  return current;
}

export function setActiveTrip(next: TripId): void {
  current = next;
}
