import { int, mysqlEnum, mysqlTable, text, timestamp, varchar, decimal, boolean, json, index } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extended with trading-specific fields.
 */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  
  // Trading preferences
  preferredTheme: mysqlEnum("preferredTheme", ["light", "dark"]).default("dark"),
  defaultPortfolioId: int("defaultPortfolioId"),
  
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * Portfolio table - represents a user's trading account
 */
export const portfolios = mysqlTable("portfolios", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  
  // Portfolio settings
  initialBalance: decimal("initialBalance", { precision: 18, scale: 2 }).notNull(),
  currentBalance: decimal("currentBalance", { precision: 18, scale: 2 }).notNull(),
  currency: varchar("currency", { length: 3 }).default("USD").notNull(),
  
  // Risk settings
  maxDrawdown: decimal("maxDrawdown", { precision: 5, scale: 2 }).default("20.00"), // percentage
  maxLeverage: decimal("maxLeverage", { precision: 5, scale: 2 }).default("1.00"),
  riskPerTrade: decimal("riskPerTrade", { precision: 5, scale: 2 }).default("2.00"), // percentage
  
  // Status
  isActive: boolean("isActive").default(true),
  isPaperTrading: boolean("isPaperTrading").default(true), // paper trading mode by default
  
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => ({
  userIdIdx: index("portfolios_userId_idx").on(table.userId),
}));

export type Portfolio = typeof portfolios.$inferSelect;
export type InsertPortfolio = typeof portfolios.$inferInsert;

/**
 * Market data cache - stores recent price data
 */
export const marketData = mysqlTable("marketData", {
  id: int("id").autoincrement().primaryKey(),
  symbol: varchar("symbol", { length: 20 }).notNull(),
  assetClass: mysqlEnum("assetClass", ["stock", "forex", "crypto", "commodity"]).notNull(),
  
  // Price data
  open: decimal("open", { precision: 18, scale: 8 }).notNull(),
  high: decimal("high", { precision: 18, scale: 8 }).notNull(),
  low: decimal("low", { precision: 18, scale: 8 }).notNull(),
  close: decimal("close", { precision: 18, scale: 8 }).notNull(),
  volume: decimal("volume", { precision: 20, scale: 2 }).notNull(),
  
  // Bid/Ask
  bid: decimal("bid", { precision: 18, scale: 8 }),
  ask: decimal("ask", { precision: 18, scale: 8 }),
  
  // Timestamp
  timestamp: timestamp("timestamp").notNull(),
  
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => ({
  symbolIdx: index("marketData_symbol_idx").on(table.symbol),
  timestampIdx: index("marketData_timestamp_idx").on(table.timestamp),
}));

export type MarketData = typeof marketData.$inferSelect;
export type InsertMarketData = typeof marketData.$inferInsert;

/**
 * Positions table - represents open/closed positions
 */
export const positions = mysqlTable("positions", {
  id: int("id").autoincrement().primaryKey(),
  portfolioId: int("portfolioId").notNull(),
  symbol: varchar("symbol", { length: 20 }).notNull(),
  assetClass: mysqlEnum("assetClass", ["stock", "forex", "crypto", "commodity"]).notNull(),
  
  // Position details
  quantity: decimal("quantity", { precision: 18, scale: 8 }).notNull(),
  entryPrice: decimal("entryPrice", { precision: 18, scale: 8 }).notNull(),
  currentPrice: decimal("currentPrice", { precision: 18, scale: 8 }).notNull(),
  
  // P&L
  unrealizedPnL: decimal("unrealizedPnL", { precision: 18, scale: 2 }).notNull(),
  realizedPnL: decimal("realizedPnL", { precision: 18, scale: 2 }).default("0.00"),
  
  // Risk management
  stopLoss: decimal("stopLoss", { precision: 18, scale: 8 }),
  takeProfit: decimal("takeProfit", { precision: 18, scale: 8 }),
  
  // Status
  status: mysqlEnum("status", ["open", "closed", "pending"]).default("open"),
  
  openedAt: timestamp("openedAt").defaultNow().notNull(),
  closedAt: timestamp("closedAt"),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => ({
  portfolioIdIdx: index("positions_portfolioId_idx").on(table.portfolioId),
  symbolIdx: index("positions_symbol_idx").on(table.symbol),
}));

export type Position = typeof positions.$inferSelect;
export type InsertPosition = typeof positions.$inferInsert;

/**
 * Strategies table - user-defined trading strategies
 */
export const strategies = mysqlTable("strategies", {
  id: int("id").autoincrement().primaryKey(),
  portfolioId: int("portfolioId").notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  
  // Strategy rules (stored as JSON)
  rules: json("rules").notNull(), // Array of condition/action pairs
  
  // Configuration
  symbols: json("symbols").notNull(), // Array of symbols to trade
  timeframe: mysqlEnum("timeframe", ["1m", "5m", "15m", "1h", "4h", "1d"]).default("1h"),
  
  // Status
  isActive: boolean("isActive").default(false),
  isBacktested: boolean("isBacktested").default(false),
  
  // Performance
  totalTrades: int("totalTrades").default(0),
  winRate: decimal("winRate", { precision: 5, scale: 2 }).default("0.00"),
  profitFactor: decimal("profitFactor", { precision: 8, scale: 2 }).default("0.00"),
  
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => ({
  portfolioIdIdx: index("strategies_portfolioId_idx").on(table.portfolioId),
}));

export type Strategy = typeof strategies.$inferSelect;
export type InsertStrategy = typeof strategies.$inferInsert;

/**
 * Trades table - executed trades and orders
 */
export const trades = mysqlTable("trades", {
  id: int("id").autoincrement().primaryKey(),
  portfolioId: int("portfolioId").notNull(),
  strategyId: int("strategyId"),
  
  // Trade details
  symbol: varchar("symbol", { length: 20 }).notNull(),
  assetClass: mysqlEnum("assetClass", ["stock", "forex", "crypto", "commodity"]).notNull(),
  
  // Order info
  orderType: mysqlEnum("orderType", ["market", "limit", "stop", "stop_limit"]).notNull(),
  side: mysqlEnum("side", ["buy", "sell"]).notNull(),
  quantity: decimal("quantity", { precision: 18, scale: 8 }).notNull(),
  entryPrice: decimal("entryPrice", { precision: 18, scale: 8 }).notNull(),
  exitPrice: decimal("exitPrice", { precision: 18, scale: 8 }),
  
  // P&L
  pnl: decimal("pnl", { precision: 18, scale: 2 }),
  pnlPercent: decimal("pnlPercent", { precision: 8, scale: 2 }),
  
  // Fees
  commission: decimal("commission", { precision: 18, scale: 2 }).default("0.00"),
  
  // Status
  status: mysqlEnum("status", ["pending", "filled", "cancelled", "closed"]).default("pending"),
  
  openedAt: timestamp("openedAt").defaultNow().notNull(),
  closedAt: timestamp("closedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => ({
  portfolioIdIdx: index("trades_portfolioId_idx").on(table.portfolioId),
  symbolIdx: index("trades_symbol_idx").on(table.symbol),
  statusIdx: index("trades_status_idx").on(table.status),
}));

export type Trade = typeof trades.$inferSelect;
export type InsertTrade = typeof trades.$inferInsert;

/**
 * Backtesting results table
 */
export const backTestResults = mysqlTable("backTestResults", {
  id: int("id").autoincrement().primaryKey(),
  strategyId: int("strategyId").notNull(),
  
  // Test parameters
  startDate: timestamp("startDate").notNull(),
  endDate: timestamp("endDate").notNull(),
  initialBalance: decimal("initialBalance", { precision: 18, scale: 2 }).notNull(),
  
  // Results
  finalBalance: decimal("finalBalance", { precision: 18, scale: 2 }).notNull(),
  totalReturn: decimal("totalReturn", { precision: 8, scale: 2 }).notNull(),
  totalTrades: int("totalTrades").notNull(),
  winningTrades: int("winningTrades").notNull(),
  losingTrades: int("losingTrades").notNull(),
  winRate: decimal("winRate", { precision: 5, scale: 2 }).notNull(),
  
  // Risk metrics
  maxDrawdown: decimal("maxDrawdown", { precision: 8, scale: 2 }).notNull(),
  sharpeRatio: decimal("sharpeRatio", { precision: 8, scale: 4 }),
  sortinoRatio: decimal("sortinoRatio", { precision: 8, scale: 4 }),
  profitFactor: decimal("profitFactor", { precision: 8, scale: 2 }),
  
  // Detailed results (JSON)
  tradeDetails: json("tradeDetails"),
  
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => ({
  strategyIdIdx: index("backTestResults_strategyId_idx").on(table.strategyId),
}));

export type BackTestResult = typeof backTestResults.$inferSelect;
export type InsertBackTestResult = typeof backTestResults.$inferInsert;

/**
 * Market sentiment data
 */
export const sentimentData = mysqlTable("sentimentData", {
  id: int("id").autoincrement().primaryKey(),
  symbol: varchar("symbol", { length: 20 }).notNull(),
  
  // Sentiment scores (-1 to 1)
  newsScore: decimal("newsScore", { precision: 3, scale: 2 }),
  socialScore: decimal("socialScore", { precision: 3, scale: 2 }),
  overallScore: decimal("overallScore", { precision: 3, scale: 2 }),
  
  // Metadata
  source: varchar("source", { length: 50 }), // 'news', 'twitter', 'reddit', etc.
  headline: text("headline"),
  
  timestamp: timestamp("timestamp").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => ({
  symbolIdx: index("sentimentData_symbol_idx").on(table.symbol),
  timestampIdx: index("sentimentData_timestamp_idx").on(table.timestamp),
}));

export type SentimentData = typeof sentimentData.$inferSelect;
export type InsertSentimentData = typeof sentimentData.$inferInsert;

/**
 * Technical indicators cache
 */
export const technicalIndicators = mysqlTable("technicalIndicators", {
  id: int("id").autoincrement().primaryKey(),
  symbol: varchar("symbol", { length: 20 }).notNull(),
  timeframe: mysqlEnum("timeframe", ["1m", "5m", "15m", "1h", "4h", "1d"]).notNull(),
  
  // Moving averages
  sma20: decimal("sma20", { precision: 18, scale: 8 }),
  sma50: decimal("sma50", { precision: 18, scale: 8 }),
  sma200: decimal("sma200", { precision: 18, scale: 8 }),
  ema12: decimal("ema12", { precision: 18, scale: 8 }),
  ema26: decimal("ema26", { precision: 18, scale: 8 }),
  
  // Oscillators
  rsi14: decimal("rsi14", { precision: 5, scale: 2 }),
  macd: decimal("macd", { precision: 18, scale: 8 }),
  macdSignal: decimal("macdSignal", { precision: 18, scale: 8 }),
  
  // Bollinger Bands
  bbUpper: decimal("bbUpper", { precision: 18, scale: 8 }),
  bbMiddle: decimal("bbMiddle", { precision: 18, scale: 8 }),
  bbLower: decimal("bbLower", { precision: 18, scale: 8 }),
  
  // Volume
  obv: decimal("obv", { precision: 20, scale: 2 }),
  
  timestamp: timestamp("timestamp").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => ({
  symbolTimeframeIdx: index("technicalIndicators_symbol_timeframe_idx").on(table.symbol, table.timeframe),
}));

export type TechnicalIndicator = typeof technicalIndicators.$inferSelect;
export type InsertTechnicalIndicator = typeof technicalIndicators.$inferInsert;

/**
 * Notifications table - stores all user notifications
 */
export const notifications = mysqlTable("notifications", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  
  // Notification details
  type: mysqlEnum("type", [
    "trade_executed",
    "price_alert",
    "risk_alert",
    "strategy_alert",
    "sentiment_alert",
    "portfolio_alert",
    "system_alert"
  ]).notNull(),
  
  title: varchar("title", { length: 255 }).notNull(),
  message: text("message").notNull(),
  
  // Related entity
  relatedEntityType: mysqlEnum("relatedEntityType", [
    "trade",
    "position",
    "strategy",
    "portfolio",
    "market_data"
  ]),
  relatedEntityId: int("relatedEntityId"),
  
  // Metadata
  metadata: json("metadata"),
  
  // Status
  isRead: boolean("isRead").default(false),
  isPinned: boolean("isPinned").default(false),
  
  // Priority
  priority: mysqlEnum("priority", ["low", "medium", "high", "critical"]).default("medium"),
  
  // Delivery channels
  sentViaEmail: boolean("sentViaEmail").default(false),
  sentViaPush: boolean("sentViaPush").default(false),
  sentViaInApp: boolean("sentViaInApp").default(true),
  
  // Timestamps
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  readAt: timestamp("readAt"),
  expiresAt: timestamp("expiresAt"),
  
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => ({
  userIdIdx: index("notifications_userId_idx").on(table.userId),
  typeIdx: index("notifications_type_idx").on(table.type),
  isReadIdx: index("notifications_isRead_idx").on(table.isRead),
  createdAtIdx: index("notifications_createdAt_idx").on(table.createdAt),
}));

export type Notification = typeof notifications.$inferSelect;
export type InsertNotification = typeof notifications.$inferInsert;

/**
 * Notification preferences table - user notification settings
 */
export const notificationPreferences = mysqlTable("notificationPreferences", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().unique(),
  
  // Notification type preferences
  tradeExecutedEnabled: boolean("tradeExecutedEnabled").default(true),
  priceAlertEnabled: boolean("priceAlertEnabled").default(true),
  riskAlertEnabled: boolean("riskAlertEnabled").default(true),
  strategyAlertEnabled: boolean("strategyAlertEnabled").default(true),
  sentimentAlertEnabled: boolean("sentimentAlertEnabled").default(true),
  portfolioAlertEnabled: boolean("portfolioAlertEnabled").default(true),
  systemAlertEnabled: boolean("systemAlertEnabled").default(true),
  
  // Delivery channel preferences
  emailNotificationsEnabled: boolean("emailNotificationsEnabled").default(false),
  pushNotificationsEnabled: boolean("pushNotificationsEnabled").default(true),
  inAppNotificationsEnabled: boolean("inAppNotificationsEnabled").default(true),
  
  // Frequency settings
  batchNotifications: boolean("batchNotifications").default(false),
  batchIntervalMinutes: int("batchIntervalMinutes").default(60),
  
  // Quiet hours
  quietHoursEnabled: boolean("quietHoursEnabled").default(false),
  quietHoursStart: varchar("quietHoursStart", { length: 5 }),
  quietHoursEnd: varchar("quietHoursEnd", { length: 5 }),
  
  // Notification retention
  retentionDays: int("retentionDays").default(30),
  
  // Sound and vibration
  soundEnabled: boolean("soundEnabled").default(true),
  vibrationEnabled: boolean("vibrationEnabled").default(true),
  
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => ({
  userIdIdx: index("notificationPreferences_userId_idx").on(table.userId),
}));

export type NotificationPreference = typeof notificationPreferences.$inferSelect;
export type InsertNotificationPreference = typeof notificationPreferences.$inferInsert;

/**
 * Notification subscriptions - track what users subscribe to
 */
export const notificationSubscriptions = mysqlTable("notificationSubscriptions", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  
  // Subscription details
  subscriptionType: mysqlEnum("subscriptionType", [
    "symbol_price",
    "portfolio_threshold",
    "strategy_performance",
    "market_event"
  ]).notNull(),
  
  // Subscription target
  targetSymbol: varchar("targetSymbol", { length: 20 }),
  targetPortfolioId: int("targetPortfolioId"),
  targetStrategyId: int("targetStrategyId"),
  
  // Subscription parameters
  parameters: json("parameters"),
  
  // Status
  isActive: boolean("isActive").default(true),
  
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => ({
  userIdIdx: index("notificationSubscriptions_userId_idx").on(table.userId),
  subscriptionTypeIdx: index("notificationSubscriptions_subscriptionType_idx").on(table.subscriptionType),
}));

export type NotificationSubscription = typeof notificationSubscriptions.$inferSelect;
export type InsertNotificationSubscription = typeof notificationSubscriptions.$inferInsert;
