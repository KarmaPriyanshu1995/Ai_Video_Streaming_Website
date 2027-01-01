import { FREE_PROMPTS } from './samples';

const SCENE = FREE_PROMPTS[2];
const PARTS = [
  ['Subject', 'Who is in the shot, down to the jewellery.'],
  ['Action', 'What happens, and how slowly.'],
  ['Location', 'The room, the year, the things in it.'],
  ['Camera', 'Where it stands and how it moves.'],
  ['Lighting', 'Which light falls on what.'],
  ['Negative prompt', 'What the tool must leave out.'],
];

/** One real prompt taken apart, next to its scene, so a buyer knows what the money is for. */
export function Anatomy() {
  const lines = new Map(SCENE.text.split('\n').map((line) => line.split(/: (.*)/, 2) as [string, string]));
  return (
    <section className="wrap grid gap-x-8 gap-y-10 py-16 sm:py-32 lg:grid-cols-12">
      <div className="lg:col-span-5">
        <div className="lg:sticky lg:top-28">
          <h2 className="text-4xl sm:text-5xl">What you get inside a prompt</h2>
          <img
            src={`/home/clip-${SCENE.clip}.webp`}
            alt={SCENE.alt}
            width={720}
            height={900}
            loading="lazy"
            decoding="async"
            className="mt-8 aspect-[4/3] w-full rounded-lg object-cover object-[50%_30%] lg:aspect-[4/5] lg:max-h-[520px]"
          />
        </div>
      </div>
      <dl className="border-t-2 border-ink lg:col-span-6 lg:col-start-7">
        {PARTS.map(([name, why]) => (
          <div key={name} className="border-b border-stoneBorder py-6 sm:grid sm:grid-cols-[11rem_1fr] sm:gap-6">
            <dt>
              <span className="block font-display text-xl font-bold">{name}</span>
              <span className="mt-1 block text-sm text-inkLight">{why}</span>
            </dt>
            <dd className="script mt-3 text-base sm:mt-0.5">{lines.get(name)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
