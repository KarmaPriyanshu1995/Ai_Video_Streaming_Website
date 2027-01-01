'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Pause, Play } from 'lucide-react';
import { Threads } from '@/components/brand/Threads';
import { CopyButton } from '@/components/CopyButton';
import { FREE_PROMPTS } from './samples';

/** What the site is for, shown rather than told: a scene playing, with its prompt on top. */
export function Hero({ sellHref }: { sellHref: string }) {
  return (
    <section className="relative isolate overflow-hidden">
      <Threads className="absolute inset-0 -z-10 h-full w-full text-ink/[0.07]" />
      <div className="wrap grid gap-x-8 gap-y-12 pb-16 pt-12 sm:pt-16 lg:grid-cols-12 lg:items-center lg:pb-20 lg:pt-10">
        <div className="lg:col-span-7">
          <h1 className="text-[clamp(56px,16vw,76px)] leading-[0.92] tracking-[-0.02em] lg:text-[clamp(84px,8.6vw,124px)]">
            Watch the video.
            <br />
            Buy its <span className="text-accent">prompt.</span>
          </h1>
          <p className="mt-6 max-w-[34ch] text-lg text-inkMuted sm:text-xl">
            Like an AI video? Get the exact words that made it. Made one yourself? Sell its prompt and keep 80%.
          </p>
          <div className="mt-8 flex flex-wrap gap-2 sm:gap-3">
            <Link href="/prompts" className="btn btn-accent py-3 sm:px-6 sm:text-lg">
              Find a prompt
            </Link>
            <Link href={sellHref} className="btn btn-line bg-white py-3 sm:px-6 sm:text-lg hover:bg-white">
              Sell your prompt
            </Link>
          </div>
        </div>
        <Scene />
      </div>
    </section>
  );
}

function Scene() {
  const [chosen, setChosen] = useState(0);
  const [playing, setPlaying] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const scene = FREE_PROMPTS[chosen];

  // Started here and not with autoplay, so it stays a still picture when less motion is asked for.
  useEffect(() => {
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) video.current!.play().catch(() => {});
  }, [chosen]);

  return (
    <div className="lg:col-span-5">
      <div className="relative sm:pl-28 lg:pl-24">
        <video
          key={scene.clip}
          ref={video}
          src={`/home/clip-${scene.clip}.mp4`}
          poster={`/home/clip-${scene.clip}.webp`}
          aria-label={scene.alt}
          muted
          loop
          playsInline
          preload="none"
          width={720}
          height={900}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          className="aspect-[4/5] max-h-[620px] w-full rounded-lg bg-ink object-cover"
        />
        <button
          type="button"
          onClick={() => (playing ? video.current!.pause() : video.current!.play().catch(() => {}))}
          aria-label={playing ? 'Pause the scene' : 'Play the scene'}
          className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-lg bg-ink/70 text-white transition-colors hover:bg-ink focus-visible:outline-white"
        >
          {playing ? (
            <Pause className="h-4 w-4 fill-current" aria-hidden />
          ) : (
            <Play className="h-4 w-4 fill-current" aria-hidden />
          )}
        </button>
        <div className="relative mx-3 -mt-16 border-t-2 border-ink bg-white p-4 sm:absolute sm:bottom-8 sm:left-0 sm:mx-0 sm:mt-0 sm:w-[300px] sm:p-5">
          <p className="script line-clamp-6">{scene.text}</p>
          <CopyButton
            text={scene.text}
            label="Copy this prompt, free"
            done="Copied"
            className="btn btn-line mt-4 w-full"
          />
        </div>
      </div>
      <div className="mt-4 sm:pl-28 lg:pl-24">
        <div role="group" aria-label="Choose a scene" className="flex gap-5 border-b border-stoneBorder">
          {FREE_PROMPTS.map(({ title }, i) => (
            <button
              key={title}
              type="button"
              aria-pressed={i === chosen}
              onClick={() => setChosen(i)}
              className="tab text-sm"
            >
              {title}
            </button>
          ))}
        </div>
        <p className="mt-3 text-sm text-inkLight">We drew this scene. Your AI tool will make its own version.</p>
      </div>
    </div>
  );
}
