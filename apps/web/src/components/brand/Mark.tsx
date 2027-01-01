/** Film strips standing side by side, cut to the shape of a play button. [x, half height] on a 24 grid. */
export const MARK: [number, number][] = [
  [3, 11],
  [7, 8.9],
  [11, 6.8],
  [15, 4.6],
  [19, 2.5],
];

export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 22 24" fill="none" stroke="currentColor" strokeWidth={2.2} className={className} aria-hidden>
      {MARK.map(([x, h]) => (
        <path key={x} d={`M${x} ${12 - h}V${12 + h}`} />
      ))}
    </svg>
  );
}
