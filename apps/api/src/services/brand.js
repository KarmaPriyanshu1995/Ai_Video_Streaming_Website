import { PolicyDocument } from '../models/PolicyDocument.js';
import { ScratchCard } from '../models/ScratchCard.js';
import { SiteSettings } from '../models/SiteSettings.js';
import { invalidate } from '../lib/cache.js';
import { logger } from '../lib/logger.js';

const OLD_BRAND = 'StoryLoom';
const BRAND = 'Cinerasa';
const renamed = (text) => text?.replaceAll(OLD_BRAND, BRAND);

// Runs once, on the first start after the site was renamed: the legal pages, questions and
// reward cards kept in the database were written with the old name. Addresses such as
// support@storyloom.in are lower case and stay as they are.
export async function renameBrandInTexts() {
  const settings = await SiteSettings.findOne({ key: 'global' }).lean();
  if (!settings || settings.brandInTexts === BRAND) return;

  const policies = await PolicyDocument.find({
    $or: [{ title: { $regex: OLD_BRAND } }, { contentMarkdown: { $regex: OLD_BRAND } }],
  }).lean();
  for (const { _id, version, title, contentMarkdown, updatedAt } of policies) {
    // The version in the filter keeps two starting servers from doing this twice.
    await PolicyDocument.updateOne(
      { _id, version },
      {
        $set: { title: renamed(title), contentMarkdown: renamed(contentMarkdown), version: version + 1 },
        $push: {
          history: {
            $each: [{ version, contentMarkdown, updatedAt, updatedByName: 'Site rename' }],
            $position: 0,
            $slice: 10,
          },
        },
      }
    );
  }
  const cards = await ScratchCard.find({ brandName: { $regex: OLD_BRAND } }).select('brandName').lean();
  for (const { _id, brandName } of cards) {
    await ScratchCard.updateOne({ _id }, { $set: { brandName: renamed(brandName) } });
  }

  const texts = { brandInTexts: BRAND };
  for (const [key, value] of Object.entries(settings)) {
    if (typeof value === 'string' && value.includes(OLD_BRAND)) texts[key] = renamed(value);
  }
  texts.faqs = (settings.faqs || []).map(({ question, answer }) => ({
    question: renamed(question),
    answer: renamed(answer),
  }));
  await SiteSettings.updateOne({ key: 'global' }, { $set: texts });
  await invalidate('config');
  logger.info({ policies: policies.length, cards: cards.length }, `stored texts now say ${BRAND}`);
}
