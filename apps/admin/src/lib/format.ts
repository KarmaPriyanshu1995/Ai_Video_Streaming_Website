export const num = (n: number) => n.toLocaleString('en-IN');

/** Paise to rupees: ₹1,250 or ₹49.50. */
export const rupees = (minor: number) =>
  `₹${(minor / 100).toLocaleString('en-IN', {
    minimumFractionDigits: minor % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;

/** "wrong_video" to "Wrong video". */
export const words = (key: string) => {
  const text = key.replace(/_/g, ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
};

export const day = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

export const plural = (n: number, one: string, many = `${one}s`) =>
  `${num(n)} ${n === 1 ? one : many}`;
