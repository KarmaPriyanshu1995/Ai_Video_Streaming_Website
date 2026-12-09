import mongoose from 'mongoose';

const adConfigSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'global', unique: true },
    adsensePublisherId: { type: String, default: '' },
    adsenseBannerSlotId: { type: String, default: '' },
    adsenseRewardedSlotId: { type: String, default: '' },
    admobAppIdAndroid: { type: String, default: '' },
    admobAppIdIos: { type: String, default: '' },
    admobRewardedUnitId: { type: String, default: 'ca-app-pub-3940256099942544/5224354917' },
    admobBannerUnitId: { type: String, default: 'ca-app-pub-3940256099942544/6300978111' },
    enableRewardedAds: { type: Boolean, default: true },
    enableDailyPass: { type: Boolean, default: true },
    enableTimerUnlock: { type: Boolean, default: true },
    dailyFreePassesPerDay: { type: Number, default: 1 },
    defaultTimerHours: { type: Number, default: 2 },
    mvpDemoAdDurationSec: { type: Number, default: 5 },
  },
  { timestamps: true }
);

export const AdConfig = mongoose.model('AdConfig', adConfigSchema);
