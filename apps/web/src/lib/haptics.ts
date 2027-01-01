const PATTERNS = { light: 8, medium: 18, error: [20, 60, 20] };

/** Android only: no browser on iPhone lets a page vibrate the phone, so there it does nothing. */
export function haptic(kind: keyof typeof PATTERNS) {
  navigator.vibrate?.(PATTERNS[kind]);
}
