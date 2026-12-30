/**
 * Business logic for Prompt Pack creation, validation, and coin-unlock flows.
 * Extracted so route handlers stay thin and this layer can be unit-tested in isolation.
 */

/** Score (0–100) how complete a creator's prompt pack fields are. 60+ required to publish. */
export function computeCompleteness({ fullPromptText, negativePrompt, characterSeed, cameraSettings, audioCue }) {
  let score = 0;
  if ((fullPromptText   || '').trim().length >= 40) score += 45;
  if ((negativePrompt   || '').trim().length >= 15) score += 15;
  if ((characterSeed    || '').trim().length >=  3) score += 15;
  if ((cameraSettings   || '').trim().length >=  5) score += 15;
  if ((audioCue         || '').trim().length >=  3) score += 10;
  return score;
}

/**
 * Validate priceMinor: must be 0 (free) or ₹29–₹999 (2900–99900 minor units).
 * Returns null on success, or an error string.
 */
export function validatePrice(priceMinor) {
  const price = Math.round(Number(priceMinor));
  if (!Number.isInteger(price) || (price !== 0 && (price < 2900 || price > 99900))) {
    return 'Prompt pack price must be Free (₹0) or between ₹29 and ₹999.';
  }
  return null;
}

/** Promo-coin cost to unlock a pack. Free packs cost 0 coins; paid packs cost ≥ 10 coins. */
export function promoCoinsCost(priceMinor) {
  return priceMinor === 0 ? 0 : Math.max(10, Math.round(priceMinor / 500));
}

/** Sanitize and shape the mutable fields that go into Mongoose $set on create/update. */
export function buildPackFields({
  episodeId,
  title,
  aiTools,
  previewText,
  fullPromptText,
  negativePrompt,
  characterSeed,
  cameraSettings,
  audioCue,
  priceMinor,
}) {
  return {
    episodeId: episodeId || null,
    title: String(title).trim().slice(0, 120),
    aiTools: Array.isArray(aiTools)
      ? aiTools.map((t) => String(t).trim()).filter(Boolean)
      : [],
    previewText: String(previewText).trim().slice(0, 300),
    fullPromptText: String(fullPromptText).trim(),
    negativePrompt: String(negativePrompt || '').trim(),
    characterSeed: String(characterSeed || '').trim(),
    cameraSettings: String(cameraSettings || '').trim(),
    audioCue: String(audioCue || '').trim(),
    priceMinor: Math.round(Number(priceMinor)),
  };
}

/** Project a pack document for public listing, redacting full prompt unless `unlocked`. */
export function projectPackForViewer(pack, { isOwner, purchasedSet }) {
  const isFree   = pack.priceMinor === 0;
  const unlocked = Boolean(isOwner || isFree || purchasedSet.has(String(pack._id)));

  const base = {
    _id:           pack._id,
    seriesId:      pack.seriesId,
    creatorId:     pack.creatorId,
    title:         pack.title,
    aiTools:       pack.aiTools,
    previewText:   pack.previewText,
    priceMinor:    pack.priceMinor,
    promoCoinsCost: promoCoinsCost(pack.priceMinor),
    salesCount:    pack.salesCount,
    unlocked,
  };

  if (!unlocked) return base;

  return {
    ...base,
    fullPromptText: pack.fullPromptText,
    negativePrompt: pack.negativePrompt,
    characterSeed:  pack.characterSeed,
    cameraSettings: pack.cameraSettings,
    audioCue:       pack.audioCue,
  };
}
