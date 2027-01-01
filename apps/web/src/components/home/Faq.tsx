import { Plus } from 'lucide-react';

const QUESTIONS = [
  [
    'What do I get when I buy a prompt?',
    'The full text the creator used to make that video, plus the negative prompt, camera and sound notes if they added them. It stays in “My prompts”, ready to copy.',
  ],
  [
    'Will my video look exactly the same?',
    'Close, but not identical. AI tools give a slightly different result every time, even with the same prompt. Each prompt says which tool it was made with.',
  ],
  [
    'Can I use the video I make for paid work?',
    'Yes. You can use it for yourself or for a client. You can’t resell or share the prompt itself.',
  ],
  [
    'Who owns a prompt after it is sold?',
    'The creator. That is why the same prompt can be sold to many people.',
  ],
  [
    'Do I have to pay to watch?',
    'No subscription. First episodes are free, and you can unlock later ones with a short ad or your daily free pass.',
  ],
];

export function Faq() {
  return (
    <section className="mx-auto mt-16 max-w-3xl px-4 sm:mt-24 sm:px-6">
      <h2 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">Common questions</h2>
      <div className="mt-6 divide-y divide-stoneBorder border-y border-stoneBorder">
        {QUESTIONS.map(([question, answer]) => (
          <details key={question} className="group">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-lg font-semibold text-ink [&::-webkit-details-marker]:hidden">
              {question}
              <Plus className="h-5 w-5 shrink-0 text-inkMuted transition-transform group-open:rotate-45" aria-hidden />
            </summary>
            <p className="pb-6 pr-10 text-base leading-relaxed text-inkMuted">{answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
