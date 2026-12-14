import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
} from 'react';

export interface WrappedSlide {
  id: string;
  theme: string;
  content: ReactNode;
}

interface WrappedStoriesProps {
  slides: WrappedSlide[];
  onClose: () => void;
  initialIndex?: number;
  durationMs?: number;
}

const TAP_MAX_MS = 250;
const TAP_MAX_MOVE_PX = 10;

function isInteractive(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest('a, button') !== null;
}

export function WrappedStories({
  slides,
  onClose,
  initialIndex = 0,
  durationMs = 6500,
}: WrappedStoriesProps) {
  const last = slides.length - 1;
  const [index, setIndex] = useState(() => Math.min(Math.max(initialIndex, 0), last));
  const [paused, setPaused] = useState(false);
  const press = useRef<{ time: number; x: number; y: number } | null>(null);

  const next = useCallback(() => setIndex((i) => Math.min(i + 1, last)), [last]);
  const prev = useCallback(() => setIndex((i) => Math.max(i - 1, 0)), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        next();
      } else if (e.key === 'ArrowLeft') {
        prev();
      } else if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, prev, onClose]);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (isInteractive(e.target)) return;
    press.current = { time: Date.now(), x: e.clientX, y: e.clientY };
    setPaused(true);
  };

  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const start = press.current;
    press.current = null;
    setPaused(false);
    if (!start) return;
    const moved = Math.hypot(e.clientX - start.x, e.clientY - start.y);
    if (Date.now() - start.time > TAP_MAX_MS || moved > TAP_MAX_MOVE_PX) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (e.clientX - rect.left < rect.width * 0.3) prev();
    else next();
  };

  const cancelPress = () => {
    press.current = null;
    setPaused(false);
  };

  const slide = slides[index];

  return (
    <div className="wrapped-backdrop">
      <button
        type="button"
        className="wrapped-nav wrapped-nav-prev"
        onClick={prev}
        disabled={index === 0}
        aria-label="Anterior"
      >
        ‹
      </button>

      <div
        className={`wrapped-frame wrapped-theme-${slide.theme}`}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={cancelPress}
        onPointerLeave={cancelPress}
      >
        <div className="wrapped-progress" aria-hidden="true">
          {slides.map((s, i) => (
            <div key={s.id} className="wrapped-progress-track">
              <div
                className={`wrapped-progress-fill${
                  i < index ? ' is-done' : i === index ? ' is-active' : ''
                }`}
                style={
                  i === index
                    ? {
                        animationDuration: `${durationMs}ms`,
                        animationPlayState: paused ? 'paused' : 'running',
                      }
                    : undefined
                }
                onAnimationEnd={i === index && index < last ? next : undefined}
              />
            </div>
          ))}
        </div>

        <button type="button" className="wrapped-close" onClick={onClose} aria-label="Cerrar">
          ×
        </button>

        <div className="wrapped-slide" key={slide.id}>
          {slide.content}
        </div>
      </div>

      <button
        type="button"
        className="wrapped-nav wrapped-nav-next"
        onClick={next}
        disabled={index === last}
        aria-label="Siguiente"
      >
        ›
      </button>
    </div>
  );
}
