export interface EpisodeRef {
  seasonNumber?: number;
  episodeNumber: number;
}

/** "episode-2", or "s2-episode-1" from the second season on. */
export function episodeSlug({ seasonNumber = 1, episodeNumber }: EpisodeRef): string {
  return `${seasonNumber > 1 ? `s${seasonNumber}-` : ''}episode-${episodeNumber}`;
}

export function findEpisode<T extends EpisodeRef>(episodes: T[], slug: string): T | undefined {
  return episodes.find((e) => episodeSlug(e) === slug);
}

export const seriesPath = (slug: string) => `/series/${encodeURIComponent(slug)}`;
export const videoPath = (slug: string, ep: EpisodeRef) => `${seriesPath(slug)}/${episodeSlug(ep)}`;
export const promptPath = (slug: string, ep: EpisodeRef) =>
  `/prompts/${encodeURIComponent(slug)}/${episodeSlug(ep)}`;

/** Names a prompt's picture, so its card and its page know they show the same one. */
export const promptPhotoId = (slug: string, ep: EpisodeRef) => `prompt:${slug}/${episodeSlug(ep)}`;
