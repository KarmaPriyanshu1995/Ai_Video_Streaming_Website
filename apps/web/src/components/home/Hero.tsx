'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowRight } from 'lucide-react';
import { MagneticLink } from './Magnetic';
import { PROMPT_PARTS } from './prompt';
import { Camera, startScene } from './scene';

const TALL = '(max-aspect-ratio: 11/10)';

// Measured on the pictures in public/home. They change only when those are rendered again.
const VIEWS = {
  wide: {
    depth: '/home/hero-wide-depth.webp',
    wide: { focus: [0.6, 0.6], rim: [0.501, 0.42, 0.093] },
    close: { focus: [0.8, 0.5], rim: [0.763, 0.434, 0.208] },
  },
  tall: {
    depth: '/home/hero-tall-depth.webp',
    wide: { focus: [0.5, 0.6], rim: [0.504, 0.47, 0.146] },
    close: { focus: [0.5, 0.7], rim: [0.5, 0.44, 0.355] },
  },
} as const;

/** Where each part starts, packed into the scene, and where it ends, in units of the
 *  picture's scale. `edge` is where its label's line starts, and `label` how far up that sits. */
const PLACES: Record<(typeof PROMPT_PARTS)[number]['key'], { width: number; from: number; to: number; edge: number; label?: number }> = {
  light: { width: 1.05, from: -1, to: -1.78, edge: 0.32 },
  weather: { width: 2.7, from: -0.5, to: -0.58, edge: 1.24, label: -0.76 },
  motion: { width: 1.1, from: -0.1, to: 0.1, edge: 0.4, label: 0.16 },
  subject: { width: 1, from: 0.6, to: 1.12, edge: 0.44 },
  place: { width: 3, from: 1.2, to: 2.3, edge: 1.3 },
};

const loaded = (image: HTMLImageElement) =>
  image.complete && image.naturalWidth
    ? Promise.resolve()
    : new Promise<void>((done, fail) => {
        image.addEventListener('load', () => done(), { once: true });
        image.addEventListener('error', () => fail(new Error(image.src)), { once: true });
      });

/**
 * The opening: a glass of chai in front of the word PROMPT. Scrolling pushes the camera into the
 * glass, then the scene comes apart into the five lines of the prompt that describe it.
 * Without WebGL the same pictures move with plain CSS; with reduced motion nothing is pinned and
 * the three views simply follow each other.
 */
export function Hero({ startHref }: { startHref: string }) {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const wide = useRef<HTMLImageElement>(null);
  const close = useRef<HTMLImageElement>(null);
  const [live, setLive] = useState(false);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const camera: Camera = { zoomWide: 1, zoomClose: 1, mix: 0, x: 0, y: 0 };
    let gone = false;
    let stopScene: (() => void) | null = null;
    let stopStory: (() => void) | null = null;

    const plain = () => {
      if (stopScene || !wide.current || !close.current) return;
      wide.current.style.transform = `scale(${camera.zoomWide})`;
      close.current.style.transform = `scale(${camera.zoomClose})`;
      close.current.style.opacity = String(camera.mix);
    };

    const tall = window.matchMedia(TALL);
    const paint = async () => {
      const view = tall.matches ? VIEWS.tall : VIEWS.wide;
      const depth = new Image();
      depth.src = view.depth;
      stopScene?.();
      stopScene = null;
      setLive(false);
      try {
        await Promise.all([wide.current!, close.current!, depth].map(loaded));
        if (gone || !canvas.current || view !== (tall.matches ? VIEWS.tall : VIEWS.wide)) return;
        stopScene = startScene(
          canvas.current,
          { image: wide.current!, focus: [...view.wide.focus], rim: [...view.wide.rim] },
          { image: close.current!, focus: [...view.close.focus], rim: [...view.close.rim] },
          depth,
          camera,
        );
        setLive(Boolean(stopScene));
      } catch {
        // A picture didn't arrive: the ones on the page stay.
      }
    };
    // The pictures change a moment after the screen turns.
    const turn = () => setTimeout(paint, 100);
    tall.addEventListener('change', turn);
    paint();

    Promise.all([import('gsap'), import('gsap/ScrollTrigger')]).then(([{ gsap }, { ScrollTrigger }]) => {
      if (gone || !root.current) return;
      gsap.registerPlugin(ScrollTrigger);
      const context = gsap.context(() => {
        const story = gsap.timeline({
          defaults: { ease: 'none' },
          scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom bottom', scrub: 0.8 },
          onUpdate: plain,
        });
        story
          .to('[data-hud]', { autoAlpha: 0, duration: 0.07 }, 0.01)
          .to(camera, { zoomWide: 2.3, duration: 0.3, ease: 'power1.in' }, 0)
          .to(camera, { mix: 1, duration: 0.1 }, 0.19)
          .fromTo(camera, { zoomClose: 1 }, { zoomClose: 1.28, duration: 0.31 }, 0.19)
          .set('[data-second]', { autoAlpha: 1 }, 0.25)
          .fromTo('[data-second] [data-line]', { yPercent: 110 }, { yPercent: 0, duration: 0.07, stagger: 0.05, ease: 'power3.out' }, 0.26)
          .to('[data-second]', { autoAlpha: 0, duration: 0.05 }, 0.45)
          .to('[data-apart]', { autoAlpha: 1, duration: 0.07 }, 0.46)
          .fromTo('[data-apart] h2 [data-line]', { yPercent: 110 }, { yPercent: 0, duration: 0.07, stagger: 0.03, ease: 'power3.out' }, 0.51);
        // From the sill up, one part at a time.
        [...PROMPT_PARTS].reverse().forEach(({ key }, i) => {
          const start = 0.53 + i * 0.075;
          const { from, to } = PLACES[key];
          const hidden = key !== 'place' && key !== 'subject';
          story
            .fromTo(
              `[data-part="${key}"]`,
              { '--y': from, autoAlpha: hidden ? 0 : 1 },
              { '--y': to, autoAlpha: 1, duration: 0.13, ease: 'power2.inOut' },
              start,
            )
            .fromTo(`[data-rule="${key}"]`, { scaleX: 0 }, { scaleX: 1, duration: 0.05 }, start + 0.08)
            .fromTo(`[data-name="${key}"]`, { autoAlpha: 0, x: 16 }, { autoAlpha: 1, x: 0, duration: 0.05 }, start + 0.1);
        });
        story.to({}, { duration: 0.06 }, 0.99);
      }, root);
      stopStory = () => context.revert();
    });

    // A mouse, a finger drawn sideways, or the tilt of the phone all look around the room.
    const look = (e: PointerEvent) => {
      camera.x = (e.clientX / window.innerWidth) * 2 - 1;
      camera.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    const tilt = (e: DeviceOrientationEvent) => {
      if (e.gamma === null || e.beta === null) return;
      camera.x = Math.max(-1, Math.min(1, e.gamma / 24));
      camera.y = Math.max(-1, Math.min(1, (e.beta - 48) / 32));
    };
    window.addEventListener('pointermove', look, { passive: true });
    window.addEventListener('deviceorientation', tilt);

    return () => {
      gone = true;
      tall.removeEventListener('change', turn);
      window.removeEventListener('pointermove', look);
      window.removeEventListener('deviceorientation', tilt);
      stopScene?.();
      stopStory?.();
    };
  }, []);

  const shot = 'absolute inset-0 h-full w-full object-cover';
  return (
    <section ref={root} lang="hi-Latn" className="relative h-[620svh] motion-reduce:h-auto">
      <div className="sticky top-0 h-[100svh] overflow-hidden motion-reduce:static motion-reduce:h-auto">
        <div className="absolute inset-0 touch-pan-y overflow-hidden motion-reduce:relative motion-reduce:h-[100svh]">
          <picture>
            <source media={TALL} srcSet="/home/hero-tall.webp" />
            <img
              ref={wide}
              src="/home/hero-wide.webp"
              srcSet="/home/hero-wide-1400.webp 1400w, /home/hero-wide.webp 2400w"
              sizes="100vw"
              alt="Baarish ki shaam, geeli khidki par garam chai ka steel glass. Peeche bade aksharon me likha hai: PROMPT."
              fetchPriority="high"
              className={`${shot} object-[60%_60%]`}
            />
          </picture>
          <picture>
            <source media={TALL} srcSet="/home/hero-close-tall.webp" />
            <img
              ref={close}
              src="/home/hero-close.webp"
              alt=""
              className={`${shot} object-[80%_50%] opacity-0 tallview:object-[50%_70%]`}
            />
          </picture>
          <canvas
            ref={canvas}
            aria-hidden
            className={`absolute inset-0 h-full w-full transition-opacity duration-500 ${live ? 'opacity-100' : 'opacity-0'}`}
          />

          <div
            data-hud
            className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink via-ink/70 to-transparent pb-8 pt-32 md:pb-12"
          >
            <div className="wrap flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
              <h1 className="max-w-[24ch] text-lead font-semibold">
                <span className="label mb-2 block text-accent">Is scene ka prompt: free</span>
                Ye chai asli nahi hai. Iska prompt asli hai.
              </h1>
              <div className="flex flex-wrap items-center justify-between gap-x-2 md:gap-x-6 whitespace-nowrap">
                <a href="#prompt" className="link inline-flex items-center gap-2 py-2 text-ui font-semibold">
                  <ArrowDown className="h-4 w-4" aria-hidden />
                  Free prompt
                </a>
                <MagneticLink href={startHref}>
                  Apna prompt becho
                  <ArrowRight data-arrow className="h-4 w-4" aria-hidden />
                </MagneticLink>
              </div>
            </div>
          </div>
        </div>

        <div
          data-second
          className="pointer-events-none invisible absolute inset-0 flex items-start pt-24 wideview:items-center wideview:pt-0 motion-reduce:hidden"
        >
          <p className="wrap font-display text-hero">
            <span className="block overflow-hidden pb-2">
              <span data-line className="block">Pehle likha.</span>
            </span>
            <span className="block overflow-hidden pb-2">
              <span data-line className="block text-accent">Phir bana.</span>
            </span>
          </p>
        </div>

        <div
          data-apart
          className="invisible absolute inset-0 overflow-hidden bg-ink [--mid:34%] [--reach:1.36] [--shift:0.55] [--unit:min(12svh,25vw)] wideview:[--mid:56%] wideview:[--reach:1.5] wideview:[--shift:0.22] wideview:[--unit:min(16svh,11vw)] motion-reduce:visible motion-reduce:relative motion-reduce:h-[100svh]"
        >
          <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_var(--mid)_45%,rgb(var(--raised)),transparent_60%)]" />
          <div className="wrap absolute inset-x-0 top-16 pt-4 wideview:top-1/2 wideview:-translate-y-1/2 wideview:pt-0">
            <h2 className="font-display text-section wideview:max-w-[30vw]">
              <span className="block overflow-hidden pb-2 tallview:inline-block">
                <span data-line className="block">Paanch hisse.&nbsp;</span>
              </span>
              <span className="block overflow-hidden pb-2 tallview:inline-block">
                <span data-line className="block text-accent">Ek prompt.</span>
              </span>
            </h2>
            <p className="mt-4 hidden max-w-[24vw] text-body text-muted wideview:lg:block">
              Har achhe AI video ke peeche itni hi saaf baat likhi hoti hai.
            </p>
          </div>
          {[...PROMPT_PARTS].reverse().map(({ key, name, phrase, image }) => {
            const { width, to, edge, label = to } = PLACES[key];
            const top = (y: string) => `calc(50% + (${y} + var(--shift)) * var(--unit))`;
            return (
              <div key={key}>
                <img
                  data-part={key}
                  src={image.src}
                  width={image.width}
                  height={image.height}
                  alt=""
                  loading="lazy"
                  className="absolute left-[var(--mid)] h-auto max-w-none -translate-x-1/2 -translate-y-1/2"
                  style={{ '--y': to, top: top('var(--y)'), width: `calc(${width} * var(--unit))` } as React.CSSProperties}
                />
                <span
                  data-rule={key}
                  aria-hidden
                  className="absolute h-px origin-left bg-surface/40"
                  style={{
                    top: top(String(label)),
                    left: `calc(var(--mid) + ${edge} * var(--unit))`,
                    width: `calc((var(--reach) - ${edge}) * var(--unit))`,
                  }}
                />
                <p
                  data-name={key}
                  className="absolute right-2 wideview:right-auto wideview:whitespace-nowrap"
                  style={{ top: `calc(${top(String(label))} - 16px)`, left: 'calc(var(--mid) + var(--reach) * var(--unit) + 8px)' }}
                >
                  <span className="block font-display text-title">{name}</span>
                  <span className="block text-label text-muted wideview:text-ui">{phrase}</span>
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
