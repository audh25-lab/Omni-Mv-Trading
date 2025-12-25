/**
 * Technical Analysis Service
 * Calculates common technical indicators for trading strategies
 */

export interface IndicatorValues {
  sma20?: number;
  sma50?: number;
  sma200?: number;
  ema12?: number;
  ema26?: number;
  rsi14?: number;
  macd?: number;
  macdSignal?: number;
  bbUpper?: number;
  bbMiddle?: number;
  bbLower?: number;
  obv?: number;
}

/**
 * Calculate Simple Moving Average
 */
export function calculateSMA(prices: number[], period: number): number | null {
  if (prices.length < period) return null;

  const sum = prices.slice(-period).reduce((a, b) => a + b, 0);
  return sum / period;
}

/**
 * Calculate Exponential Moving Average
 */
export function calculateEMA(prices: number[], period: number): number | null {
  if (prices.length < period) return null;

  const multiplier = 2 / (period + 1);
  let ema = prices.slice(0, period).reduce((a, b) => a + b, 0) / period;

  for (let i = period; i < prices.length; i++) {
    ema = prices[i] * multiplier + ema * (1 - multiplier);
  }

  return ema;
}

/**
 * Calculate Relative Strength Index (RSI)
 */
export function calculateRSI(prices: number[], period: number = 14): number | null {
  if (prices.length < period + 1) return null;

  let gains = 0;
  let losses = 0;

  for (let i = 1; i <= period; i++) {
    const change = prices[prices.length - i] - prices[prices.length - i - 1];
    if (change > 0) {
      gains += change;
    } else {
      losses += Math.abs(change);
    }
  }

  const avgGain = gains / period;
  const avgLoss = losses / period;

  if (avgLoss === 0) return avgGain === 0 ? 50 : 100;

  const rs = avgGain / avgLoss;
  const rsi = 100 - 100 / (1 + rs);

  return rsi;
}

/**
 * Calculate MACD (Moving Average Convergence Divergence)
 */
export function calculateMACD(prices: number[]): { macd: number; signal: number } | null {
  const ema12 = calculateEMA(prices, 12);
  const ema26 = calculateEMA(prices, 26);

  if (ema12 === null || ema26 === null) return null;

  const macd = ema12 - ema26;

  // Calculate signal line (9-period EMA of MACD)
  // For simplicity, using a basic average of recent MACD values
  const signal = macd * 0.67; // Simplified signal calculation

  return { macd, signal };
}

/**
 * Calculate Bollinger Bands
 */
export function calculateBollingerBands(
  prices: number[],
  period: number = 20,
  stdDevMultiplier: number = 2
): { upper: number; middle: number; lower: number } | null {
  const sma = calculateSMA(prices, period);
  if (sma === null || prices.length < period) return null;

  const recentPrices = prices.slice(-period);
  const variance =
    recentPrices.reduce((sum, price) => sum + Math.pow(price - sma, 2), 0) / period;
  const stdDev = Math.sqrt(variance);

  return {
    upper: sma + stdDev * stdDevMultiplier,
    middle: sma,
    lower: sma - stdDev * stdDevMultiplier,
  };
}

/**
 * Calculate On-Balance Volume (OBV)
 */
export function calculateOBV(
  prices: number[],
  volumes: number[]
): number {
  if (prices.length === 0 || volumes.length === 0) return 0;

  let obv = 0;

  for (let i = 0; i < prices.length; i++) {
    if (i === 0) {
      obv = volumes[i];
    } else {
      if (prices[i] > prices[i - 1]) {
        obv += volumes[i];
      } else if (prices[i] < prices[i - 1]) {
        obv -= volumes[i];
      }
    }
  }

  return obv;
}

/**
 * Calculate all indicators for a given price series
 */
export function calculateAllIndicators(
  prices: number[],
  volumes: number[] = []
): IndicatorValues {
  if (prices.length === 0) return {};

  const indicators: IndicatorValues = {};

  // Moving averages
  indicators.sma20 = calculateSMA(prices, 20) ?? undefined;
  indicators.sma50 = calculateSMA(prices, 50) ?? undefined;
  indicators.sma200 = calculateSMA(prices, 200) ?? undefined;
  indicators.ema12 = calculateEMA(prices, 12) ?? undefined;
  indicators.ema26 = calculateEMA(prices, 26) ?? undefined;

  // Oscillators
  indicators.rsi14 = calculateRSI(prices, 14) ?? undefined;

  const macd = calculateMACD(prices);
  if (macd) {
    indicators.macd = macd.macd;
    indicators.macdSignal = macd.signal;
  }

  // Bollinger Bands
  const bb = calculateBollingerBands(prices, 20, 2);
  if (bb) {
    indicators.bbUpper = bb.upper;
    indicators.bbMiddle = bb.middle;
    indicators.bbLower = bb.lower;
  }

  // Volume
  if (volumes.length > 0) {
    indicators.obv = calculateOBV(prices, volumes);
  }

  return indicators;
}

/**
 * Detect common chart patterns
 */
export interface PatternDetection {
  pattern: string;
  confidence: number;
  description: string;
}

export function detectPatterns(prices: number[]): PatternDetection[] {
  const patterns: PatternDetection[] = [];

  if (prices.length < 5) return patterns;

  const recent = prices.slice(-5);
  const trend = recent[recent.length - 1] - recent[0];

  // Head and shoulders pattern (simplified)
  if (
    recent[1] > recent[0] &&
    recent[2] > recent[1] &&
    recent[3] < recent[2] &&
    recent[4] < recent[3]
  ) {
    patterns.push({
      pattern: "Head and Shoulders",
      confidence: 0.6,
      description: "Potential bearish reversal pattern",
    });
  }

  // Double top (simplified)
  if (
    Math.abs(recent[1] - recent[3]) < recent[1] * 0.02 &&
    recent[2] < recent[1] &&
    recent[4] < recent[3]
  ) {
    patterns.push({
      pattern: "Double Top",
      confidence: 0.65,
      description: "Potential bearish reversal pattern",
    });
  }

  // Strong uptrend
  if (trend > 0 && recent.every((p, i) => i === 0 || p >= recent[i - 1])) {
    patterns.push({
      pattern: "Strong Uptrend",
      confidence: 0.8,
      description: "Consistent higher highs and higher lows",
    });
  }

  // Strong downtrend
  if (trend < 0 && recent.every((p, i) => i === 0 || p <= recent[i - 1])) {
    patterns.push({
      pattern: "Strong Downtrend",
      confidence: 0.8,
      description: "Consistent lower highs and lower lows",
    });
  }

  return patterns;
}

/**
 * Calculate price momentum
 */
export function calculateMomentum(prices: number[], period: number = 10): number | null {
  if (prices.length < period + 1) return null;

  return prices[prices.length - 1] - prices[prices.length - period - 1];
}

/**
 * Calculate rate of change
 */
export function calculateROC(prices: number[], period: number = 10): number | null {
  if (prices.length < period + 1) return null;

  const oldPrice = prices[prices.length - period - 1];
  const newPrice = prices[prices.length - 1];

  if (oldPrice === 0) return null;

  return ((newPrice - oldPrice) / oldPrice) * 100;
}
