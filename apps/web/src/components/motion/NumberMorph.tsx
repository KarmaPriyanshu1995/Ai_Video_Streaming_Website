/** A number whose digits roll to the new value one by one. Anything that isn't a digit stays put. */
export function NumberMorph({ value, className = '' }: { value: string | number; className?: string }) {
  const text = String(value);
  return (
    <span className={`inline-flex tabular-nums ${className}`}>
      <span className="sr-only">{text}</span>
      {/* Keyed from the right, so the units column stays the units column when a digit is added. */}
      {[...text].map((char, i) => (
        <span key={text.length - i} aria-hidden className="inline-block h-[1.2em] overflow-hidden leading-[1.2]">
          {/\d/.test(char) ? (
            <span
              className="block transition-transform duration-500"
              style={{ transform: `translateY(${-10 * Number(char)}%)` }}
            >
              {'0123456789'.split('').map((d) => (
                <span key={d} className="block h-[1.2em]">
                  {d}
                </span>
              ))}
            </span>
          ) : (
            <span className="whitespace-pre">{char}</span>
          )}
        </span>
      ))}
    </span>
  );
}
