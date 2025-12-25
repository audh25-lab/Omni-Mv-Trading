import { eq, and, desc, gte, lte } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { 
  InsertUser, 
  users, 
  portfolios, 
  positions, 
  trades, 
  strategies,
  marketData,
  sentimentData,
  technicalIndicators,
  backTestResults
} from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

/**
 * Portfolio queries
 */
export async function getUserPortfolios(userId: number) {
  const db = await getDb();
  if (!db) return [];

  return db.select().from(portfolios).where(eq(portfolios.userId, userId));
}

export async function getPortfolioById(portfolioId: number) {
  const db = await getDb();
  if (!db) return null;

  const result = await db.select().from(portfolios).where(eq(portfolios.id, portfolioId)).limit(1);
  return result.length > 0 ? result[0] : null;
}

export async function createPortfolio(data: typeof portfolios.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db.insert(portfolios).values(data);
  return result;
}

/**
 * Position queries
 */
export async function getPortfolioPositions(portfolioId: number) {
  const db = await getDb();
  if (!db) return [];

  return db.select().from(positions).where(eq(positions.portfolioId, portfolioId));
}

export async function getOpenPositions(portfolioId: number) {
  const db = await getDb();
  if (!db) return [];

  return db.select().from(positions).where(
    and(
      eq(positions.portfolioId, portfolioId),
      eq(positions.status, "open")
    )
  );
}

export async function createPosition(data: typeof positions.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  return db.insert(positions).values(data);
}

export async function updatePosition(positionId: number, data: Partial<typeof positions.$inferInsert>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  return db.update(positions).set(data).where(eq(positions.id, positionId));
}

/**
 * Trade queries
 */
export async function getPortfolioTrades(portfolioId: number, limit: number = 100) {
  const db = await getDb();
  if (!db) return [];

  return db.select()
    .from(trades)
    .where(eq(trades.portfolioId, portfolioId))
    .orderBy(desc(trades.createdAt))
    .limit(limit);
}

export async function createTrade(data: typeof trades.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  return db.insert(trades).values(data);
}

export async function updateTrade(tradeId: number, data: Partial<typeof trades.$inferInsert>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  return db.update(trades).set(data).where(eq(trades.id, tradeId));
}

/**
 * Strategy queries
 */
export async function getPortfolioStrategies(portfolioId: number) {
  const db = await getDb();
  if (!db) return [];

  return db.select().from(strategies).where(eq(strategies.portfolioId, portfolioId));
}

export async function getStrategyById(strategyId: number) {
  const db = await getDb();
  if (!db) return null;

  const result = await db.select().from(strategies).where(eq(strategies.id, strategyId)).limit(1);
  return result.length > 0 ? result[0] : null;
}

export async function createStrategy(data: typeof strategies.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  return db.insert(strategies).values(data);
}

export async function updateStrategy(strategyId: number, data: Partial<typeof strategies.$inferInsert>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  return db.update(strategies).set(data).where(eq(strategies.id, strategyId));
}

/**
 * Market data queries
 */
export async function getLatestMarketData(symbol: string) {
  const db = await getDb();
  if (!db) return null;

  const result = await db.select()
    .from(marketData)
    .where(eq(marketData.symbol, symbol))
    .orderBy(desc(marketData.timestamp))
    .limit(1);

  return result.length > 0 ? result[0] : null;
}

export async function getMarketDataRange(symbol: string, startDate: Date, endDate: Date) {
  const db = await getDb();
  if (!db) return [];

  return db.select()
    .from(marketData)
    .where(
      and(
        eq(marketData.symbol, symbol),
        gte(marketData.timestamp, startDate),
        lte(marketData.timestamp, endDate)
      )
    )
    .orderBy(desc(marketData.timestamp));
}

export async function saveMarketData(data: typeof marketData.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  return db.insert(marketData).values(data);
}

/**
 * Technical indicators queries
 */
export async function getLatestIndicators(symbol: string, timeframe: string) {
  const db = await getDb();
  if (!db) return null;

  const result = await db.select()
    .from(technicalIndicators)
    .where(
      and(
        eq(technicalIndicators.symbol, symbol),
        eq(technicalIndicators.timeframe, timeframe as any)
      )
    )
    .orderBy(desc(technicalIndicators.timestamp))
    .limit(1);

  return result.length > 0 ? result[0] : null;
}

export async function saveTechnicalIndicators(data: typeof technicalIndicators.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  return db.insert(technicalIndicators).values(data);
}

/**
 * Sentiment data queries
 */
export async function getLatestSentiment(symbol: string) {
  const db = await getDb();
  if (!db) return null;

  const result = await db.select()
    .from(sentimentData)
    .where(eq(sentimentData.symbol, symbol))
    .orderBy(desc(sentimentData.timestamp))
    .limit(1);

  return result.length > 0 ? result[0] : null;
}

export async function saveSentimentData(data: typeof sentimentData.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  return db.insert(sentimentData).values(data);
}

/**
 * Backtesting results queries
 */
export async function getStrategyBacktestResults(strategyId: number) {
  const db = await getDb();
  if (!db) return [];

  return db.select()
    .from(backTestResults)
    .where(eq(backTestResults.strategyId, strategyId))
    .orderBy(desc(backTestResults.createdAt));
}

export async function saveBacktestResults(data: typeof backTestResults.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  return db.insert(backTestResults).values(data);
}
