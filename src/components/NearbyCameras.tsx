import { useMemo, useState } from 'react';
import { camerasNear, formatDistance, nearbyMeters, nearestCamera } from '../cctv';
import { CameraStill } from './CameraStill';

export function NearbyCameras({ lat, lng }: { lat: number; lng: number }) {
  const near = useMemo(() => camerasNear(lat, lng), [lat, lng]);
  const nearest = useMemo(() => nearestCamera(lat, lng), [lat, lng]);
  const [openId, setOpenId] = useState<string | null>(null);
  const shown = near.find((camera) => camera.id === openId) ?? near[0] ?? null;

  if (lat === 0 && lng === 0) return null;

  if (near.length === 0) {
    return (
      <section className="cam-near" aria-label="附近摄像头">
        <p className="cam-near__title">附近摄像头</p>
        <p className="fine">
          {nearbyMeters() / 1000} 公里内没有可用的摄像头。
          {nearest && nearest.meters <= 50000 ? `最近的是 ${nearest.name}，约 ${formatDistance(nearest.meters)}。` : ''}
          仍看下面的参考图。
        </p>
      </section>
    );
  }

  return (
    <section className="cam-near" aria-label="附近摄像头">
        <p className="cam-near__title">附近摄像头</p>
        <p className="fine">这是附近的定时画面或直播，不是这个站点本身。</p>
      {near.length > 1 ? (
        <div className="cam-near__list">
          {near.map((camera) => (
            <button
              key={camera.id}
              type="button"
              className={shown?.id === camera.id ? 'is-on' : ''}
              onClick={() => setOpenId(camera.id)}
            >
              {camera.name} · {formatDistance(camera.meters)}
            </button>
          ))}
        </div>
      ) : null}
      {shown ? <CameraStill camera={shown} compact /> : null}
    </section>
  );
}
