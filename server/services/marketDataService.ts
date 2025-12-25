import { saveMarketData, getLatestMarketData } from "../db";
import { InsertMarketData } from "../../drizzle/schema";

/**
 * Market data service handles real-time price feeds and data aggregation
 */

interface PriceUpdate {
  symbol: string;
  assetClass: "stock" | "forex" | "crypto" | "commodity";
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  bid?: number;
  ask?: number;
  timestamp: Date;
}

interface SubscriptionCallback {
  (data: PriceUpdate): void;
}

class MarketDataService {
  private subscriptions: Map<string, Set<SubscriptionCallback>> = new Map();
  private priceCache: Map<string, PriceUpdate> = new Map();

  /**
   * Subscribe to price updates for a symbol
   */
  subscribe(symbol: string, callback: SubscriptionCallback): () => void {
    if (!this.subscriptions.has(symbol)) {
      this.subscriptions.set(symbol, new Set());
    }

    this.subscriptions.get(symbol)!.add(callback);

    // Return unsubscribe function
    return () => {
      const subs = this.subscriptions.get(symbol);
      if (subs) {
        subs.delete(callback);
        if (subs.size === 0) {
          this.subscriptions.delete(symbol);
        }
      }
    };
  }

  /**
   * Publish a price update to all subscribers
   */
  async publishUpdate(update: PriceUpdate): Promise<void> {
    // Update cache
    this.priceCache.set(update.symbol, update);

    // Save to database
    try {
      const marketDataRecord: InsertMarketData = {
        symbol: update.symbol,
        assetClass: update.assetClass,
        open: update.open.toString(),
        high: update.high.toString(),
        low: update.low.toString(),
        close: update.close.toString(),
        volume: update.volume.toString(),
        bid: update.bid?.toString(),
        ask: update.ask?.toString(),
        timestamp: update.timestamp,
      };

      await saveMarketData(marketDataRecord);
    } catch (error) {
      console.error("[MarketDataService] Failed to save market data:", error);
    }

    // Notify subscribers
    const subscribers = this.subscriptions.get(update.symbol);
    if (subscribers) {
      subscribers.forEach((callback) => {
        try {
          callback(update);
        } catch (error) {
          console.error("[MarketDataService] Subscriber callback error:", error);
        }
      });
    }
  }

  /**
   * Get cached price for a symbol
   */
  getPrice(symbol: string): PriceUpdate | undefined {
    return this.priceCache.get(symbol);
  }

  /**
   * Get all cached prices
   */
  getAllPrices(): PriceUpdate[] {
    return Array.from(this.priceCache.values());
  }

  /**
   * Get subscriber count for a symbol
   */
  getSubscriberCount(symbol: string): number {
    return this.subscriptions.get(symbol)?.size ?? 0;
  }

  /**
   * Clear cache
   */
  clearCache(): void {
    this.priceCache.clear();
  }
}

export const marketDataService = new MarketDataService();

/**
 * Mock data provider for development/testing
 * In production, this would connect to real market data APIs
 */
export async function generateMockPriceUpdate(symbol: string): Promise<PriceUpdate> {
  const basePrice = Math.random() * 500 + 50;
  const volatility = 0.02;
  const change = (Math.random() - 0.5) * volatility;

  const open = basePrice;
  const close = basePrice * (1 + change);
  const high = Math.max(open, close) * (1 + Math.random() * 0.01);
  const low = Math.min(open, close) * (1 - Math.random() * 0.01);

  return {
    symbol,
    assetClass: "stock",
    open,
    high,
    low,
    close,
    volume: Math.floor(Math.random() * 10000000),
    bid: close * 0.9999,
    ask: close * 1.0001,
    timestamp: new Date(),
  };
}

/**
 * Simulate real-time price updates
 */
export function startMockPriceStream(symbols: string[], intervalMs: number = 1000): () => void {
  const intervals: NodeJS.Timeout[] = [];

  symbols.forEach((symbol) => {
    const interval = setInterval(async () => {
      const update = await generateMockPriceUpdate(symbol);
      await marketDataService.publishUpdate(update);
    }, intervalMs);

    intervals.push(interval);
  });

  // Return cleanup function
  return () => {
    intervals.forEach((interval) => clearInterval(interval));
  };
}
