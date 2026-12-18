import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { formatDistance, stillSrc, type CameraHit } from '../cctv';

export function CameraStill({ camera, compact = false }: { camera: CameraHit; compact?: boolean }) {
  const [tick, setTick] = useState(() => Date.now());
  const [failed, setFailed] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const live = Boolean(camera.embedUrl);

  useEffect(() => {
    setFailed(false);
    setTick(Date.now());
    setZoomed(false);
    if (live) return;
    const timer = window.setInterval(() => setTick(Date.now()), 8000);
    return () => window.clearInterval(timer);
  }, [camera.id, live]);

  const src = live ? camera.embedUrl! : stillSrc(camera, tick);
  const alt = `${camera.name} 的摄像头画面`;
  const hint = live ? '实时直播' : '大约每 8 秒刷新一次';

  return (
    <figure className={`cam-still${compact ? ' cam-still--compact' : ''}`}>
      <div className="cam-still__row">
        {live ? (
          <LiveFrame src={src} title={alt} />
        ) : failed ? (
          <p className="cam-still__fail">这张画面暂时没有取到。</p>
        ) : (
          <button type="button" className="cam-still__open" onClick={() => setZoomed(true)} aria-label={`放大：${camera.name}`}>
            <img src={src} alt={alt} onError={() => setFailed(true)} onLoad={() => setFailed(false)} />
          </button>
        )}
        <p className="cam-still__hint">
          {live ? (
            hint
          ) : (
            <>
              大约每 8 秒
              <br />
              刷新一次
            </>
          )}
        </p>
      </div>
      {live ? (
        <button type="button" className="text-btn cam-still__zoom" onClick={() => setZoomed(true)}>
          放大
        </button>
      ) : null}
      <figcaption>
        <strong>{camera.name}</strong>
        <span>
          附近摄像头，不是这个站点本身 · {formatDistance(camera.meters)}
          {camera.source ? ` · ${camera.source}` : ''}
        </span>
      </figcaption>
      {zoomed && (live || !failed) ? (
        <CameraZoom src={src} alt={alt} live={live} hint={hint} onClose={() => setZoomed(false)} />
      ) : null}
    </figure>
  );
}

function LiveFrame({ src, title }: { src: string; title: string }) {
  return (
    <iframe
      className="cam-still__live"
      src={src}
      title={title}
      allow="autoplay; encrypted-media; picture-in-picture"
      allowFullScreen
      referrerPolicy="strict-origin-when-cross-origin"
    />
  );
}

function CameraZoom({
  src,
  alt,
  live,
  hint,
  onClose,
}: {
  src: string;
  alt: string;
  live: boolean;
  hint: string;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    const onCancel = (event: Event) => {
      event.preventDefault();
      onClose();
    };
    dialog.addEventListener('cancel', onCancel);
    return () => {
      dialog.removeEventListener('cancel', onCancel);
      if (dialog.open) dialog.close();
    };
  }, [onClose]);

  return createPortal(
    <dialog
      ref={ref}
      className="photo-zoom cam-zoom"
      aria-label={alt}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="photo-zoom__bar">
        <p className="cam-still__hint">{hint}</p>
        <button type="button" className="text-btn" onClick={onClose}>
          关闭
        </button>
      </div>
      <div className="photo-zoom__frame">
        {live ? <LiveFrame src={src} title={alt} /> : <img src={src} alt={alt} />}
      </div>
    </dialog>,
    document.body,
  );
}
