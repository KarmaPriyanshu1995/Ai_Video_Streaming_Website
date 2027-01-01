export interface Overview {
  /** How many things wait for a decision. Missing while the API runs an older version. */
  waiting?: Record<'series' | 'reports' | 'creators' | 'payouts' | 'refunds' | 'ads', number>;
  sales?: {
    last30d: { count: number; totalMinor: number };
    allTime: { count: number; totalMinor: number };
    creatorShareMinor: number;
  };
  dailyVisits?: DayVisits[];
  uniqueVisitors: number;
  totalVideoViews: number;
  accounts?: number;
  newAccounts30d?: number;
  activeCreators: number;
  liveSeries?: number;
  topSeries: Array<{
    _id: string;
    title: string;
    genre: string;
    coverUrl?: string;
    totalViews: number;
  }>;
}

export interface DayVisits {
  date: string;
  visits: number;
}

export interface UserRow {
  _id: string;
  name: string;
  email: string;
  role: 'viewer' | 'creator' | 'admin';
  creatorStatus: 'none' | 'pending' | 'approved' | 'rejected';
  creatorChannelName?: string;
  creatorBio?: string;
  isActive: boolean;
  createdAt?: string;
}

export interface SeriesRow {
  _id: string;
  title: string;
  genre: string;
  coverUrl?: string;
  aiToolUsed?: string;
  status: 'pending' | 'approved' | 'rejected';
  hiddenByReports?: boolean;
  rejectionReason?: string;
  featured: boolean;
  totalViews: number;
  creatorId?: { name: string; creatorChannelName?: string };
}

export interface EpisodePreview {
  _id: string;
  episodeNumber: number;
  title: string;
  videoUrl: string;
  accessType: string;
  views: number;
}

export interface ReportRow {
  _id: string;
  reason: string;
  details: string;
  status: 'open' | 'reviewed' | 'dismissed';
  seriesId?: SeriesRow;
  reporterId?: { name: string; email: string };
}

export type OfferType = 'free_pass' | 'discount_pct' | 'creator_bonus_pct';

export interface OfferRow {
  _id: string;
  code: string;
  title: string;
  offerType: OfferType;
  value: number;
  maxRedemptions: number;
  redemptionCount: number;
  isActive: boolean;
  expiresAt: string;
}

export interface PayoutRow {
  _id: string;
  amountUsd?: number;
  amountMinor?: number;
  upiId?: string;
  status: 'pending' | 'approved' | 'paid' | 'rejected';
  paymentMethod: string;
  transactionRef: string;
  adminNote: string;
  createdAt?: string;
  creatorId?: { name: string; email: string; creatorChannelName?: string };
}

export interface RefundRow {
  _id: string;
  reason: string;
  status: string;
  amountMinor: number;
  razorpayPaymentId: string;
  lastError?: string;
  promptPackId?: { title: string };
  buyerUserId?: { name: string; email: string };
}

export interface SiteSettings {
  autoApproveCreators: boolean;
  autoApproveSeries?: boolean;
  announcementEnabled: boolean;
  announcementText: string;
  announcementLink: string;
}

export interface AdConfig {
  adsensePublisherId: string;
  adsenseBannerSlotId: string;
  admobRewardedUnitId: string;
}

export interface PolicyRow {
  slug: string;
  title: string;
  contentMarkdown: string;
  version: number;
}

export interface AdCampaignRow {
  _id: string;
  businessName: string;
  title: string;
  headline: string;
  ctaText?: string;
  destinationUrl?: string;
  targetCountry?: string;
  targetCity: string;
  targetPostalCode?: string;
  radiusKm?: number;
  dailyBudgetMinor: number;
  totalBudgetMinor?: number;
  spentMinor?: number;
  impressions?: number;
  clicks?: number;
  completions?: number;
  placement: string;
  status: string;
  mediaUrl?: string;
  mediaType?: string;
  moderationNote?: string;
}
