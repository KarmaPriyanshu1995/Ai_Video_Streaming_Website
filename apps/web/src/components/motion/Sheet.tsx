'use client';

import { useCallback, useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { createSpring, project, rubber, Spring } from '@/lib/spring';

/**
 * A panel that rises from the bottom on phones and sits in the middle on wider screens.
 * Swipe down, tap outside, press Escape or use the button to close it.
 */
export function Sheet({
  label,
  onClose,
  done = false,
  children,
}: {
  label: string;
  /** Called once the panel has left the screen. */
  onClose: () => void;
  /** Set it when the job is finished: the panel then leaves by itself. */
  done?: boolean;
  children: React.ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const backdrop = useRef<HTMLDivElement>(null);
  const spring = useRef<Spring | null>(null);
  const closing = useRef(false);
  const drag = useRef<{ y: number; from: number; lastY: number; lastT: number; speed: number; held: boolean } | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const travel = () => window.innerHeight - (panel.current?.offsetTop || 0);

  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    const s = createSpring(
      travel(),
      (y) => {
        if (!panel.current || !backdrop.current) return;
        panel.current.style.transform = `translateY(${y}px)`;
        backdrop.current.style.opacity = String(Math.max(0, Math.min(1, 1 - y / travel())));
      },
      () => {
        if (closing.current) onCloseRef.current();
      }
    );
    spring.current = s;
    s.set(s.value);
    s.to(0);
    return () => {
      s.stop();
      el.close();
    };
  }, []);

  // A panel taller than the screen scrolls; a shorter one leaves every swipe to us.
  useEffect(() => {
    const el = panel.current!;
    el.style.touchAction = el.scrollHeight > el.clientHeight + 1 ? 'pan-y' : 'none';
  });

  const close = useCallback((speed?: number) => {
    closing.current = true;
    spring.current?.to(travel(), speed);
  }, []);

  useEffect(() => {
    if (done) close();
  }, [done, close]);

  const release = () => {
    const d = drag.current;
    drag.current = null;
    if (!d?.held) return;
    const y = spring.current!.value;
    if (y + project(d.speed) > (panel.current?.offsetHeight || 0) / 2) close(d.speed);
    else {
      closing.current = false;
      spring.current!.to(0, d.speed);
    }
  };

  return (
    <dialog
      ref={dialog}
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      className="m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden bg-transparent p-0 text-ink backdrop:bg-transparent"
    >
      <div ref={backdrop} aria-hidden onClick={() => close()} className="absolute inset-0 bg-ink/50 opacity-0" />
      <div className="pointer-events-none flex h-full flex-col justify-end sm:items-center sm:justify-center sm:p-4">
        <div
          ref={panel}
          onPointerDown={(e) => {
            if (panel.current!.scrollTop > 0 || (e.pointerType === 'mouse' && e.button !== 0)) return;
            drag.current = {
              y: e.clientY,
              from: spring.current!.value,
              lastY: e.clientY,
              lastT: e.timeStamp,
              speed: 0,
              held: false,
            };
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (!d) return;
            const moved = e.clientY - d.y;
            if (!d.held) {
              if (Math.abs(moved) < 6) return;
              d.held = true;
              closing.current = false;
              panel.current!.setPointerCapture(e.pointerId);
            }
            const dt = (e.timeStamp - d.lastT) / 1000;
            if (dt > 0) d.speed = 0.6 * ((e.clientY - d.lastY) / dt) + 0.4 * d.speed;
            d.lastY = e.clientY;
            d.lastT = e.timeStamp;
            const y = d.from + moved;
            spring.current!.set(y < 0 ? rubber(y) : y);
          }}
          onPointerUp={release}
          onPointerCancel={release}
          className="sheet-tail pointer-events-auto relative max-h-[88dvh] w-full overflow-y-auto overscroll-contain rounded-t-3xl bg-white px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-3 will-change-transform sm:max-w-md sm:rounded-3xl sm:p-6"
        >
          <div aria-hidden className="mx-auto mb-2 h-1 w-9 rounded-full bg-ink/20 sm:hidden" />
          <button
            type="button"
            onClick={() => close()}
            aria-label="Close"
            className="absolute right-3 top-3 z-10 flex h-11 w-11 items-center justify-center rounded-full text-inkMuted hover:bg-sand hover:text-ink"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
          {children}
        </div>
      </div>
    </dialog>
  );
}
