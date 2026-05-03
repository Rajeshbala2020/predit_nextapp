export type PredictionDirection = "UP" | "DOWN";

export interface PredictionRecord {
  id: number;
  symbol: string;
  prediction: PredictionDirection;
  confidence: number;
  created_at: string;
}

export interface NotificationRecord {
  id: number;
  user_id: string;
  symbol: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

export interface WatchlistRow {
  id: number;
  symbol: string;
  created_at: string;
  /** From indian_stocks when available */
  company_name?: string | null;
  exchange?: string | null;
}

export interface NewsItem {
  title: string;
  summary: string;
  url: string;
  publishedAt: string;
}

export interface IndianStockLite {
  symbol: string;
  company_name: string;
  exchange: string;
  yf_symbol: string;
}

export interface IndianStockInsights {
  symbol: string;
  companyName: string;
  exchange: string;
  yfSymbol: string;
  currency: string;
  currentPrice: number;
  dayChangePercent: number;
  previousClose?: number;
  open?: number;
  marketCap?: number;
  peRatio?: number;
  eps?: number;
  beta?: number;
  dividendYield?: number;
  dayHigh?: number;
  dayLow?: number;
  volume?: number;
  avgVolume?: number;
  nextDayDirection: "UP" | "DOWN";
  nextDayTarget: number;
  weekDirection: "UP" | "DOWN";
  weekTarget: number;
  confidence: number;
  sector?: string;
  industry?: string;
  website?: string;
  fiftyTwoWeekHigh?: number;
  fiftyTwoWeekLow?: number;
  summary?: string;
  newsSentimentScore?: number;
  trendScore?: number;
  combinedSignal?: number;
  isinNumber?: string;
  listingDate?: string;
  faceValue?: number;
  paidUpValue?: number;
  marketLot?: number;
  newsQualityScore?: number;
  newsQualityLabel?: "LOW" | "MEDIUM" | "HIGH";
  newsSourceMix?: string[];
  featureReasons?: string[];
  investmentView?: "BUY_BIAS" | "HOLD_WAIT" | "CAUTION";
  riskLevel?: "LOW" | "MEDIUM" | "HIGH";
  horizons?: Array<{
    label: string;
    days: number;
    direction: "UP" | "DOWN";
    targetPrice: number;
    expectedReturnPct: number;
    confidence: number;
    bullTargetPrice: number;
    baseTargetPrice: number;
    bearTargetPrice: number;
  }>;
  news: NewsItem[];
}

export interface ModelMetric {
  horizonDays: number;
  total: number;
  hitRate: number;
  avgReturn: number;
  lastUpdated: string;
}

export interface ModelPerformance {
  metrics: ModelMetric[];
  totalOutcomes: number;
}
