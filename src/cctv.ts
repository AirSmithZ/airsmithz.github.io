import anzSnapshot from './data/cctvSnapshot.json';
import janSnapshot from './data/janCctvSnapshot.json';
import { activeTrip } from './activeTrip';

export interface Camera {
  id: string;
  name: string;
  lat: number;
  lng: number;
  source: string;
  /** 定时静帧。部分镜头的 /frame 不返回图片，改走这条地址。 */
  stillUrl?: string;
  /** 没有静帧的直播页，例如 YouTube。 */
  embedUrl?: string;
}

export interface CameraHit extends Camera {
  meters: number;
}

/** 澳新行程：选中节点后只标这么近的摄像头。法国意大利更紧，见 nearbyMeters。 */
export const NEARBY_METERS = 5000;

/** 法国意大利只认大约 1 公里内的镜头，避免把几公里外的高速摄像头算到景点上。 */
export function nearbyMeters(): number {
  return activeTrip() === 'jan' ? 1000 : NEARBY_METERS;
}

interface RawCamera extends Camera {
  still_url?: string;
  embed_url?: string;
}

function cameraFile(): { note: string; cameras: RawCamera[] } {
  return (activeTrip() === 'jan' ? janSnapshot : anzSnapshot) as { note: string; cameras: RawCamera[] };
}

export function cameraSnapshotNote(): string {
  return cameraFile().note;
}

/** 定位附近没有摄像头时，说明这份快照盖到哪里。 */
export function cameraGapNote(): string {
  if (activeTrip() === 'jan') {
    return '这份摄像头是法国、意大利行程里，离节点大约 1 公里、并且能出画面的镜头。更远的高速摄像头没有放进来。';
  }
  return '这份摄像头只覆盖香港、昆士兰、新南威尔士和新西兰。地图上行程节点附近的摄像头仍会标出来。';
}

function cameras(): Camera[] {
  return cameraFile().cameras.map((camera) => ({
    id: camera.id,
    name: camera.name,
    lat: camera.lat,
    lng: camera.lng,
    source: camera.source,
    ...(camera.still_url ? { stillUrl: camera.still_url } : {}),
    ...(camera.embed_url ? { embedUrl: camera.embed_url } : {}),
  }));
}

export function distanceMeters(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const toRad = Math.PI / 180;
  const dLat = (bLat - aLat) * toRad;
  const dLng = (bLng - aLng) * toRad;
  const lat1 = aLat * toRad;
  const lat2 = bLat * toRad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)} 米`;
  return `${(meters / 1000).toFixed(meters < 10000 ? 1 : 0)} 公里`;
}

export function camerasNear(lat: number, lng: number, radius = nearbyMeters(), limit = 12): CameraHit[] {
  const hits: CameraHit[] = [];
  for (const camera of cameras()) {
    const meters = distanceMeters(lat, lng, camera.lat, camera.lng);
    if (meters <= radius) hits.push({ ...camera, meters });
  }
  hits.sort((a, b) => a.meters - b.meters);
  return hits.slice(0, limit);
}

export function nearestCamera(lat: number, lng: number): CameraHit | null {
  let best: CameraHit | null = null;
  for (const camera of cameras()) {
    const meters = distanceMeters(lat, lng, camera.lat, camera.lng);
    if (!best || meters < best.meters) best = { ...camera, meters };
  }
  return best;
}

export function frameUrl(id: string, tick: number): string {
  return `https://osirisai.live/api/cctv/frame?id=${encodeURIComponent(id)}&t=${tick}`;
}

/** 静帧地址。有 stillUrl 时不再请求 /frame，那个接口对直播镜头会直接失败。 */
export function stillSrc(camera: Camera, tick: number): string {
  if (!camera.stillUrl) return frameUrl(camera.id, tick);
  const join = camera.stillUrl.includes('?') ? '&' : '?';
  return `${camera.stillUrl}${join}t=${tick}`;
}

export function camerasNearPoints(
  points: Array<{ lat: number; lng: number }>,
  radius = nearbyMeters(),
  limit = 40,
): CameraHit[] {
  const best = new Map<string, CameraHit>();
  for (const point of points) {
    for (const camera of camerasNear(point.lat, point.lng, radius, 24)) {
      const prev = best.get(camera.id);
      if (!prev || camera.meters < prev.meters) best.set(camera.id, camera);
    }
  }
  return [...best.values()].sort((a, b) => a.meters - b.meters).slice(0, limit);
}
