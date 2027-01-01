import { COMING_SOON } from './samples';

/** Our own stories as strips of frames, the wide frame first on one and last on the other. */
export function ComingSoon() {
  return (
    <section className="on-dark bg-ink text-white">
      <div className="wrap py-16 sm:py-28">
        <h2 className="text-4xl sm:text-5xl">Coming soon</h2>
        {COMING_SOON.map((show, i) => (
          <article key={show.title} className={i ? 'mt-16 sm:mt-24' : 'mt-8 sm:mt-12'}>
            <div
              className={`grid h-[260px] grid-cols-[2fr_1fr] gap-1 overflow-hidden rounded-lg sm:h-[380px] lg:h-[560px] ${
                i ? 'sm:grid-cols-[1fr_1fr_2fr]' : 'sm:grid-cols-[2fr_1fr_1fr]'
              }`}
            >
              {show.frames.map((frame, n) => (
                <img
                  key={frame.name}
                  src={`/home/still-${frame.name}.webp`}
                  alt={frame.alt}
                  width={n ? 480 : 800}
                  height={n ? 600 : 1000}
                  loading="lazy"
                  decoding="async"
                  className={`h-full w-full object-cover object-[50%_60%] ${n === 0 && i ? 'sm:order-last' : ''} ${n === 2 ? 'hidden sm:block' : ''}`}
                />
              ))}
            </div>
            <div className="mt-5 grid gap-x-8 gap-y-2 sm:grid-cols-2">
              <div>
                <h3 className="text-3xl">{show.title}</h3>
                <p className="mt-1 text-base text-white/70">{show.genre}</p>
              </div>
              <p className="max-w-[46ch] text-lg text-white/80">{show.text}</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
