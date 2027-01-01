import { CopyButton } from '@/components/CopyButton';
import { SAMPLE_PROMPT } from './prompt';

/**
 * The dark room's screen lights up as it is scrolled to, and the sample prompt is read out on it
 * word by word. HomeScreen moves it; without scripts or motion it is simply lit and readable.
 */
export function Story() {
  return (
    <section id="prompt" data-screen-room lang="hi-Latn" className="relative h-[240svh] motion-reduce:h-auto">
      <div className="sticky top-0 flex h-[100svh] items-center overflow-hidden motion-reduce:static motion-reduce:h-auto motion-reduce:py-24">
        <div aria-hidden data-glow className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgb(var(--surface)/0.28),transparent_70%)]" />
        <div className="wrap relative">
          <div data-screen className="flex min-h-[72svh] flex-col justify-between gap-8 rounded bg-surface p-6 text-ink md:p-12 lg:p-16">
            <h2 className="label">Baarish wali chai: poora prompt</h2>
            <p lang="en" className="font-display text-title md:text-lead lg:text-[clamp(30px,3.6vw,64px)] lg:leading-[1.16]">
              {SAMPLE_PROMPT.split(' ').map((word, i) => (
                <span key={i} data-word>
                  {word}{' '}
                </span>
              ))}
            </p>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="max-w-[44ch] text-ui md:text-body">
                Copy karo, apne AI video tool me daalo, aur apni chai banao. Free hai.
              </p>
              <CopyButton
                text={SAMPLE_PROMPT}
                label="Prompt copy karo"
                done="Copy ho gaya"
                className="btn min-w-52 bg-ink text-surface hover:bg-raised"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
