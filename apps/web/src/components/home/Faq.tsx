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
  ['Who owns a prompt after it is sold?', 'The creator. That is why the same prompt can be sold to many people.'],
  [
    'Do I have to pay to watch?',
    'No subscription. First episodes are free, and later ones open with a short ad or your daily free pass.',
  ],
];

export function Faq() {
  return (
    <section className="wrap grid gap-x-8 gap-y-8 py-16 sm:py-32 lg:grid-cols-12">
      <h2 className="text-4xl sm:text-5xl lg:col-span-4">Before you buy or sell</h2>
      <div className="border-t-2 border-ink lg:col-span-7 lg:col-start-6">
        {QUESTIONS.map(([question, answer]) => (
          <details key={question} className="group border-b border-stoneBorder">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 font-display text-xl font-bold [&::-webkit-details-marker]:hidden">
              {question}
              <Plus className="h-5 w-5 shrink-0 text-inkMuted transition-transform group-open:rotate-45" aria-hidden />
            </summary>
            <p className="max-w-[60ch] pb-6 pr-10 text-base text-inkMuted">{answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
