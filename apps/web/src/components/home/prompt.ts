/**
 * The sample prompt the home page is built around. The scene at the top was modelled from
 * these words, part by part, so the pictures in public/home and the text here go together.
 */
export const PROMPT_PARTS = [
  {
    key: 'light',
    name: 'Roshni',
    phrase: 'blue evening light, one warm lamp',
    image: { src: '/home/part-light.webp', width: 640, height: 800 },
  },
  {
    key: 'weather',
    name: 'Mausam',
    phrase: 'monsoon rain on the window pane',
    image: { src: '/home/part-weather.webp', width: 1000, height: 500 },
  },
  {
    key: 'motion',
    name: 'Harkat',
    phrase: 'only the steam moves',
    image: { src: '/home/part-motion.webp', width: 480, height: 480 },
  },
  {
    key: 'subject',
    name: 'Cheez',
    phrase: 'a steel glass of hot chai',
    image: { src: '/home/part-subject.webp', width: 760, height: 1140 },
  },
  {
    key: 'place',
    name: 'Jagah',
    phrase: 'a wet wooden window sill',
    image: { src: '/home/part-place.webp', width: 1000, height: 500 },
  },
] as const;

export const SAMPLE_PROMPT =
  'A steel glass of hot chai on a wet wooden window sill, monsoon rain on the window pane behind, blue evening light, one warm lamp from the left, only the steam moves, camera locked, close-up, shallow depth of field, no text.';
