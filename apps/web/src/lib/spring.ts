/** The one spring every movement on the site uses. globals.css has the same curve as --spring. */
const STIFFNESS = 170;
const DAMPING = 26;
const STEP = 1 / 240;

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Where a flick would come to rest, as iOS scrolling does it. Speed is in px per second. */
export const project = (speed: number) => speed * 0.18;

/** Past the edge the finger moves things only half as far. */
export const rubber = (distance: number) => distance * 0.5;

export interface Spring {
  /** Heads for a new target from wherever it is now, keeping its speed unless one is given. */
  to: (target: number, speed?: number) => void;
  /** Jumps there and stops, as when a finger takes hold. */
  set: (value: number) => void;
  stop: () => void;
  readonly value: number;
}

export function createSpring(
  value: number,
  onChange: (value: number) => void,
  onRest?: (value: number) => void,
  /** How close counts as arrived: half a pixel, or less for a scale of 0 to 1. */
  precision = 0.5
): Spring {
  let target = value;
  let speed = 0;
  let frame = 0;
  let last = 0;

  const tick = (now: number) => {
    // A tab that was in the background must not make the spring explode.
    let left = Math.min((now - last) / 1000, 0.064);
    last = now;
    for (; left > 0; left -= STEP) {
      speed += (-STIFFNESS * (value - target) - DAMPING * speed) * STEP;
      value += speed * STEP;
    }
    if (Math.abs(value - target) < precision && Math.abs(speed) < precision * 10) {
      value = target;
      speed = 0;
      frame = 0;
      onChange(value);
      onRest?.(value);
      return;
    }
    onChange(value);
    frame = requestAnimationFrame(tick);
  };

  const stop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };

  return {
    to(next, withSpeed) {
      target = next;
      if (withSpeed !== undefined) speed = withSpeed;
      if (reducedMotion()) {
        stop();
        value = next;
        speed = 0;
        onChange(value);
        onRest?.(value);
      } else if (!frame) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    },
    set(next) {
      stop();
      value = target = next;
      speed = 0;
      onChange(value);
    },
    stop,
    get value() {
      return value;
    },
  };
}
