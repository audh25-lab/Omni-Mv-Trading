// server/_core/index.ts
import "dotenv/config";
import express2 from "express";
import { createServer } from "http";
import net from "net";
import { createExpressMiddleware } from "@trpc/server/adapters/express";

// shared/const.ts
var COOKIE_NAME = "app_session_id";
var ONE_YEAR_MS = 1e3 * 60 * 60 * 24 * 365;
var AXIOS_TIMEOUT_MS = 3e4;
var UNAUTHED_ERR_MSG = "Please login (10001)";
var NOT_ADMIN_ERR_MSG = "You do not have required permission (10002)";

// server/db.ts
import { eq, and, desc, gte, lte } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";

// drizzle/schema.ts
import { int, mysqlEnum, mysqlTable, text, timestamp, varchar, decimal, boolean, json, index } from "drizzle-orm/mysql-core";
var users = mysqlTable("users", {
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
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull()
});
var portfolios = mysqlTable("portfolios", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  // Portfolio settings
  initialBalance: decimal("initialBalance", { precision: 18, scale: 2 }).notNull(),
  currentBalance: decimal("currentBalance", { precision: 18, scale: 2 }).notNull(),
  currency: varchar("currency", { length: 3 }).default("USD").notNull(),
  // Risk settings
  maxDrawdown: decimal("maxDrawdown", { precision: 5, scale: 2 }).default("20.00"),
  // percentage
  maxLeverage: decimal("maxLeverage", { precision: 5, scale: 2 }).default("1.00"),
  riskPerTrade: decimal("riskPerTrade", { precision: 5, scale: 2 }).default("2.00"),
  // percentage
  // Status
  isActive: boolean("isActive").default(true),
  isPaperTrading: boolean("isPaperTrading").default(true),
  // paper trading mode by default
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull()
}, (table) => ({
  userIdIdx: index("portfolios_userId_idx").on(table.userId)
}));
var marketData = mysqlTable("marketData", {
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
  createdAt: timestamp("createdAt").defaultNow().notNull()
}, (table) => ({
  symbolIdx: index("marketData_symbol_idx").on(table.symbol),
  timestampIdx: index("marketData_timestamp_idx").on(table.timestamp)
}));
var positions = mysqlTable("positions", {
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
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull()
}, (table) => ({
  portfolioIdIdx: index("positions_portfolioId_idx").on(table.portfolioId),
  symbolIdx: index("positions_symbol_idx").on(table.symbol)
}));
var strategies = mysqlTable("strategies", {
  id: int("id").autoincrement().primaryKey(),
  portfolioId: int("portfolioId").notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  // Strategy rules (stored as JSON)
  rules: json("rules").notNull(),
  // Array of condition/action pairs
  // Configuration
  symbols: json("symbols").notNull(),
  // Array of symbols to trade
  timeframe: mysqlEnum("timeframe", ["1m", "5m", "15m", "1h", "4h", "1d"]).default("1h"),
  // Status
  isActive: boolean("isActive").default(false),
  isBacktested: boolean("isBacktested").default(false),
  // Performance
  totalTrades: int("totalTrades").default(0),
  winRate: decimal("winRate", { precision: 5, scale: 2 }).default("0.00"),
  profitFactor: decimal("profitFactor", { precision: 8, scale: 2 }).default("0.00"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull()
}, (table) => ({
  portfolioIdIdx: index("strategies_portfolioId_idx").on(table.portfolioId)
}));
var trades = mysqlTable("trades", {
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
  createdAt: timestamp("createdAt").defaultNow().notNull()
}, (table) => ({
  portfolioIdIdx: index("trades_portfolioId_idx").on(table.portfolioId),
  symbolIdx: index("trades_symbol_idx").on(table.symbol),
  statusIdx: index("trades_status_idx").on(table.status)
}));
var backTestResults = mysqlTable("backTestResults", {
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
  createdAt: timestamp("createdAt").defaultNow().notNull()
}, (table) => ({
  strategyIdIdx: index("backTestResults_strategyId_idx").on(table.strategyId)
}));
var sentimentData = mysqlTable("sentimentData", {
  id: int("id").autoincrement().primaryKey(),
  symbol: varchar("symbol", { length: 20 }).notNull(),
  // Sentiment scores (-1 to 1)
  newsScore: decimal("newsScore", { precision: 3, scale: 2 }),
  socialScore: decimal("socialScore", { precision: 3, scale: 2 }),
  overallScore: decimal("overallScore", { precision: 3, scale: 2 }),
  // Metadata
  source: varchar("source", { length: 50 }),
  // 'news', 'twitter', 'reddit', etc.
  headline: text("headline"),
  timestamp: timestamp("timestamp").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull()
}, (table) => ({
  symbolIdx: index("sentimentData_symbol_idx").on(table.symbol),
  timestampIdx: index("sentimentData_timestamp_idx").on(table.timestamp)
}));
var technicalIndicators = mysqlTable("technicalIndicators", {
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
  createdAt: timestamp("createdAt").defaultNow().notNull()
}, (table) => ({
  symbolTimeframeIdx: index("technicalIndicators_symbol_timeframe_idx").on(table.symbol, table.timeframe)
}));

// server/_core/env.ts
var ENV = {
  appId: process.env.VITE_APP_ID ?? "",
  cookieSecret: process.env.JWT_SECRET ?? "",
  databaseUrl: process.env.DATABASE_URL ?? "",
  oAuthServerUrl: process.env.OAUTH_SERVER_URL ?? "",
  ownerOpenId: process.env.OWNER_OPEN_ID ?? "",
  isProduction: process.env.NODE_ENV === "production",
  forgeApiUrl: process.env.BUILT_IN_FORGE_API_URL ?? "",
  forgeApiKey: process.env.BUILT_IN_FORGE_API_KEY ?? ""
};

// server/db.ts
var _db = null;
async function getDb() {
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
async function upsertUser(user) {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }
  try {
    const values = {
      openId: user.openId
    };
    const updateSet = {};
    const textFields = ["name", "email", "loginMethod"];
    const assignNullable = (field) => {
      const value = user[field];
      if (value === void 0) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };
    textFields.forEach(assignNullable);
    if (user.lastSignedIn !== void 0) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== void 0) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = "admin";
      updateSet.role = "admin";
    }
    if (!values.lastSignedIn) {
      values.lastSignedIn = /* @__PURE__ */ new Date();
    }
    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = /* @__PURE__ */ new Date();
    }
    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}
async function getUserByOpenId(openId) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return void 0;
  }
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result.length > 0 ? result[0] : void 0;
}
async function getUserPortfolios(userId) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(portfolios).where(eq(portfolios.userId, userId));
}
async function getPortfolioById(portfolioId) {
  const db = await getDb();
  if (!db) return null;
  const result = await db.select().from(portfolios).where(eq(portfolios.id, portfolioId)).limit(1);
  return result.length > 0 ? result[0] : null;
}
async function createPortfolio(data) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(portfolios).values(data);
  return result;
}
async function getPortfolioPositions(portfolioId) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(positions).where(eq(positions.portfolioId, portfolioId));
}
async function getOpenPositions(portfolioId) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(positions).where(
    and(
      eq(positions.portfolioId, portfolioId),
      eq(positions.status, "open")
    )
  );
}
async function getPortfolioTrades(portfolioId, limit = 100) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(trades).where(eq(trades.portfolioId, portfolioId)).orderBy(desc(trades.createdAt)).limit(limit);
}
async function getPortfolioStrategies(portfolioId) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(strategies).where(eq(strategies.portfolioId, portfolioId));
}
async function getStrategyById(strategyId) {
  const db = await getDb();
  if (!db) return null;
  const result = await db.select().from(strategies).where(eq(strategies.id, strategyId)).limit(1);
  return result.length > 0 ? result[0] : null;
}
async function createStrategy(data) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.insert(strategies).values(data);
}
async function updateStrategy(strategyId, data) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.update(strategies).set(data).where(eq(strategies.id, strategyId));
}
async function getLatestMarketData(symbol) {
  const db = await getDb();
  if (!db) return null;
  const result = await db.select().from(marketData).where(eq(marketData.symbol, symbol)).orderBy(desc(marketData.timestamp)).limit(1);
  return result.length > 0 ? result[0] : null;
}
async function saveMarketData(data) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.insert(marketData).values(data);
}
async function getLatestIndicators(symbol, timeframe) {
  const db = await getDb();
  if (!db) return null;
  const result = await db.select().from(technicalIndicators).where(
    and(
      eq(technicalIndicators.symbol, symbol),
      eq(technicalIndicators.timeframe, timeframe)
    )
  ).orderBy(desc(technicalIndicators.timestamp)).limit(1);
  return result.length > 0 ? result[0] : null;
}
async function getLatestSentiment(symbol) {
  const db = await getDb();
  if (!db) return null;
  const result = await db.select().from(sentimentData).where(eq(sentimentData.symbol, symbol)).orderBy(desc(sentimentData.timestamp)).limit(1);
  return result.length > 0 ? result[0] : null;
}

// server/_core/cookies.ts
function isSecureRequest(req) {
  if (req.protocol === "https") return true;
  const forwardedProto = req.headers["x-forwarded-proto"];
  if (!forwardedProto) return false;
  const protoList = Array.isArray(forwardedProto) ? forwardedProto : forwardedProto.split(",");
  return protoList.some((proto) => proto.trim().toLowerCase() === "https");
}
function getSessionCookieOptions(req) {
  return {
    httpOnly: true,
    path: "/",
    sameSite: "none",
    secure: isSecureRequest(req)
  };
}

// shared/_core/errors.ts
var HttpError = class extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
    this.name = "HttpError";
  }
};
var ForbiddenError = (msg) => new HttpError(403, msg);

// server/_core/sdk.ts
import axios from "axios";
import { parse as parseCookieHeader } from "cookie";
import { SignJWT, jwtVerify } from "jose";
var isNonEmptyString = (value) => typeof value === "string" && value.length > 0;
var EXCHANGE_TOKEN_PATH = `/webdev.v1.WebDevAuthPublicService/ExchangeToken`;
var GET_USER_INFO_PATH = `/webdev.v1.WebDevAuthPublicService/GetUserInfo`;
var GET_USER_INFO_WITH_JWT_PATH = `/webdev.v1.WebDevAuthPublicService/GetUserInfoWithJwt`;
var OAuthService = class {
  constructor(client) {
    this.client = client;
    console.log("[OAuth] Initialized with baseURL:", ENV.oAuthServerUrl);
    if (!ENV.oAuthServerUrl) {
      console.error(
        "[OAuth] ERROR: OAUTH_SERVER_URL is not configured! Set OAUTH_SERVER_URL environment variable."
      );
    }
  }
  decodeState(state) {
    const redirectUri = atob(state);
    return redirectUri;
  }
  async getTokenByCode(code, state) {
    const payload = {
      clientId: ENV.appId,
      grantType: "authorization_code",
      code,
      redirectUri: this.decodeState(state)
    };
    const { data } = await this.client.post(
      EXCHANGE_TOKEN_PATH,
      payload
    );
    return data;
  }
  async getUserInfoByToken(token) {
    const { data } = await this.client.post(
      GET_USER_INFO_PATH,
      {
        accessToken: token.accessToken
      }
    );
    return data;
  }
};
var createOAuthHttpClient = () => axios.create({
  baseURL: ENV.oAuthServerUrl,
  timeout: AXIOS_TIMEOUT_MS
});
var SDKServer = class {
  client;
  oauthService;
  constructor(client = createOAuthHttpClient()) {
    this.client = client;
    this.oauthService = new OAuthService(this.client);
  }
  deriveLoginMethod(platforms, fallback) {
    if (fallback && fallback.length > 0) return fallback;
    if (!Array.isArray(platforms) || platforms.length === 0) return null;
    const set = new Set(
      platforms.filter((p) => typeof p === "string")
    );
    if (set.has("REGISTERED_PLATFORM_EMAIL")) return "email";
    if (set.has("REGISTERED_PLATFORM_GOOGLE")) return "google";
    if (set.has("REGISTERED_PLATFORM_APPLE")) return "apple";
    if (set.has("REGISTERED_PLATFORM_MICROSOFT") || set.has("REGISTERED_PLATFORM_AZURE"))
      return "microsoft";
    if (set.has("REGISTERED_PLATFORM_GITHUB")) return "github";
    const first = Array.from(set)[0];
    return first ? first.toLowerCase() : null;
  }
  /**
   * Exchange OAuth authorization code for access token
   * @example
   * const tokenResponse = await sdk.exchangeCodeForToken(code, state);
   */
  async exchangeCodeForToken(code, state) {
    return this.oauthService.getTokenByCode(code, state);
  }
  /**
   * Get user information using access token
   * @example
   * const userInfo = await sdk.getUserInfo(tokenResponse.accessToken);
   */
  async getUserInfo(accessToken) {
    const data = await this.oauthService.getUserInfoByToken({
      accessToken
    });
    const loginMethod = this.deriveLoginMethod(
      data?.platforms,
      data?.platform ?? data.platform ?? null
    );
    return {
      ...data,
      platform: loginMethod,
      loginMethod
    };
  }
  parseCookies(cookieHeader) {
    if (!cookieHeader) {
      return /* @__PURE__ */ new Map();
    }
    const parsed = parseCookieHeader(cookieHeader);
    return new Map(Object.entries(parsed));
  }
  getSessionSecret() {
    const secret = ENV.cookieSecret;
    return new TextEncoder().encode(secret);
  }
  /**
   * Create a session token for a Manus user openId
   * @example
   * const sessionToken = await sdk.createSessionToken(userInfo.openId);
   */
  async createSessionToken(openId, options = {}) {
    return this.signSession(
      {
        openId,
        appId: ENV.appId,
        name: options.name || ""
      },
      options
    );
  }
  async signSession(payload, options = {}) {
    const issuedAt = Date.now();
    const expiresInMs = options.expiresInMs ?? ONE_YEAR_MS;
    const expirationSeconds = Math.floor((issuedAt + expiresInMs) / 1e3);
    const secretKey = this.getSessionSecret();
    return new SignJWT({
      openId: payload.openId,
      appId: payload.appId,
      name: payload.name
    }).setProtectedHeader({ alg: "HS256", typ: "JWT" }).setExpirationTime(expirationSeconds).sign(secretKey);
  }
  async verifySession(cookieValue) {
    if (!cookieValue) {
      console.warn("[Auth] Missing session cookie");
      return null;
    }
    try {
      const secretKey = this.getSessionSecret();
      const { payload } = await jwtVerify(cookieValue, secretKey, {
        algorithms: ["HS256"]
      });
      const { openId, appId, name } = payload;
      if (!isNonEmptyString(openId) || !isNonEmptyString(appId) || !isNonEmptyString(name)) {
        console.warn("[Auth] Session payload missing required fields");
        return null;
      }
      return {
        openId,
        appId,
        name
      };
    } catch (error) {
      console.warn("[Auth] Session verification failed", String(error));
      return null;
    }
  }
  async getUserInfoWithJwt(jwtToken) {
    const payload = {
      jwtToken,
      projectId: ENV.appId
    };
    const { data } = await this.client.post(
      GET_USER_INFO_WITH_JWT_PATH,
      payload
    );
    const loginMethod = this.deriveLoginMethod(
      data?.platforms,
      data?.platform ?? data.platform ?? null
    );
    return {
      ...data,
      platform: loginMethod,
      loginMethod
    };
  }
  async authenticateRequest(req) {
    const cookies = this.parseCookies(req.headers.cookie);
    const sessionCookie = cookies.get(COOKIE_NAME);
    const session = await this.verifySession(sessionCookie);
    if (!session) {
      throw ForbiddenError("Invalid session cookie");
    }
    const sessionUserId = session.openId;
    const signedInAt = /* @__PURE__ */ new Date();
    let user = await getUserByOpenId(sessionUserId);
    if (!user) {
      try {
        const userInfo = await this.getUserInfoWithJwt(sessionCookie ?? "");
        await upsertUser({
          openId: userInfo.openId,
          name: userInfo.name || null,
          email: userInfo.email ?? null,
          loginMethod: userInfo.loginMethod ?? userInfo.platform ?? null,
          lastSignedIn: signedInAt
        });
        user = await getUserByOpenId(userInfo.openId);
      } catch (error) {
        console.error("[Auth] Failed to sync user from OAuth:", error);
        throw ForbiddenError("Failed to sync user info");
      }
    }
    if (!user) {
      throw ForbiddenError("User not found");
    }
    await upsertUser({
      openId: user.openId,
      lastSignedIn: signedInAt
    });
    return user;
  }
};
var sdk = new SDKServer();

// server/_core/oauth.ts
function getQueryParam(req, key) {
  const value = req.query[key];
  return typeof value === "string" ? value : void 0;
}
function registerOAuthRoutes(app) {
  app.get("/api/oauth/callback", async (req, res) => {
    const code = getQueryParam(req, "code");
    const state = getQueryParam(req, "state");
    if (!code || !state) {
      res.status(400).json({ error: "code and state are required" });
      return;
    }
    try {
      const tokenResponse = await sdk.exchangeCodeForToken(code, state);
      const userInfo = await sdk.getUserInfo(tokenResponse.accessToken);
      if (!userInfo.openId) {
        res.status(400).json({ error: "openId missing from user info" });
        return;
      }
      await upsertUser({
        openId: userInfo.openId,
        name: userInfo.name || null,
        email: userInfo.email ?? null,
        loginMethod: userInfo.loginMethod ?? userInfo.platform ?? null,
        lastSignedIn: /* @__PURE__ */ new Date()
      });
      const sessionToken = await sdk.createSessionToken(userInfo.openId, {
        name: userInfo.name || "",
        expiresInMs: ONE_YEAR_MS
      });
      const cookieOptions = getSessionCookieOptions(req);
      res.cookie(COOKIE_NAME, sessionToken, { ...cookieOptions, maxAge: ONE_YEAR_MS });
      res.redirect(302, "/");
    } catch (error) {
      console.error("[OAuth] Callback failed", error);
      res.status(500).json({ error: "OAuth callback failed" });
    }
  });
}

// server/_core/systemRouter.ts
import { z } from "zod";

// server/_core/notification.ts
import { TRPCError } from "@trpc/server";
var TITLE_MAX_LENGTH = 1200;
var CONTENT_MAX_LENGTH = 2e4;
var trimValue = (value) => value.trim();
var isNonEmptyString2 = (value) => typeof value === "string" && value.trim().length > 0;
var buildEndpointUrl = (baseUrl) => {
  const normalizedBase = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
  return new URL(
    "webdevtoken.v1.WebDevService/SendNotification",
    normalizedBase
  ).toString();
};
var validatePayload = (input) => {
  if (!isNonEmptyString2(input.title)) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Notification title is required."
    });
  }
  if (!isNonEmptyString2(input.content)) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Notification content is required."
    });
  }
  const title = trimValue(input.title);
  const content = trimValue(input.content);
  if (title.length > TITLE_MAX_LENGTH) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: `Notification title must be at most ${TITLE_MAX_LENGTH} characters.`
    });
  }
  if (content.length > CONTENT_MAX_LENGTH) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: `Notification content must be at most ${CONTENT_MAX_LENGTH} characters.`
    });
  }
  return { title, content };
};
async function notifyOwner(payload) {
  const { title, content } = validatePayload(payload);
  if (!ENV.forgeApiUrl) {
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Notification service URL is not configured."
    });
  }
  if (!ENV.forgeApiKey) {
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Notification service API key is not configured."
    });
  }
  const endpoint = buildEndpointUrl(ENV.forgeApiUrl);
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        accept: "application/json",
        authorization: `Bearer ${ENV.forgeApiKey}`,
        "content-type": "application/json",
        "connect-protocol-version": "1"
      },
      body: JSON.stringify({ title, content })
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      console.warn(
        `[Notification] Failed to notify owner (${response.status} ${response.statusText})${detail ? `: ${detail}` : ""}`
      );
      return false;
    }
    return true;
  } catch (error) {
    console.warn("[Notification] Error calling notification service:", error);
    return false;
  }
}

// server/_core/trpc.ts
import { initTRPC, TRPCError as TRPCError2 } from "@trpc/server";
import superjson from "superjson";
var t = initTRPC.context().create({
  transformer: superjson
});
var router = t.router;
var publicProcedure = t.procedure;
var requireUser = t.middleware(async (opts) => {
  const { ctx, next } = opts;
  if (!ctx.user) {
    throw new TRPCError2({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
  }
  return next({
    ctx: {
      ...ctx,
      user: ctx.user
    }
  });
});
var protectedProcedure = t.procedure.use(requireUser);
var adminProcedure = t.procedure.use(
  t.middleware(async (opts) => {
    const { ctx, next } = opts;
    if (!ctx.user || ctx.user.role !== "admin") {
      throw new TRPCError2({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
    }
    return next({
      ctx: {
        ...ctx,
        user: ctx.user
      }
    });
  })
);

// server/_core/systemRouter.ts
var systemRouter = router({
  health: publicProcedure.input(
    z.object({
      timestamp: z.number().min(0, "timestamp cannot be negative")
    })
  ).query(() => ({
    ok: true
  })),
  notifyOwner: adminProcedure.input(
    z.object({
      title: z.string().min(1, "title is required"),
      content: z.string().min(1, "content is required")
    })
  ).mutation(async ({ input }) => {
    const delivered = await notifyOwner(input);
    return {
      success: delivered
    };
  })
});

// server/routers.ts
import { z as z2 } from "zod";

// server/services/portfolioAnalyticsService.ts
async function calculatePortfolioMetrics(portfolioId, initialBalance) {
  const positions2 = await getPortfolioPositions(portfolioId);
  const trades2 = await getPortfolioTrades(portfolioId, 1e3);
  let totalValue = 0;
  let totalCost = 0;
  let unrealizedPnL = 0;
  positions2.forEach((position) => {
    if (position.status === "open") {
      const positionValue = Number(position.quantity) * Number(position.currentPrice);
      const positionCost = Number(position.quantity) * Number(position.entryPrice);
      const positionPnL = Number(position.unrealizedPnL);
      totalValue += positionValue;
      totalCost += positionCost;
      unrealizedPnL += positionPnL;
    }
  });
  let realizedPnL = 0;
  let winningTrades = 0;
  let losingTrades = 0;
  let totalWins = 0;
  let totalLosses = 0;
  trades2.forEach((trade) => {
    if (trade.status === "closed" && trade.pnl !== null) {
      const pnl = Number(trade.pnl);
      realizedPnL += pnl;
      if (pnl > 0) {
        winningTrades++;
        totalWins += pnl;
      } else if (pnl < 0) {
        losingTrades++;
        totalLosses += Math.abs(pnl);
      }
    }
  });
  const totalTrades = trades2.filter((t2) => t2.status === "closed").length;
  const totalPnL = unrealizedPnL + realizedPnL;
  const totalReturn = initialBalance > 0 ? totalPnL / initialBalance * 100 : 0;
  const winRate = totalTrades > 0 ? winningTrades / totalTrades * 100 : 0;
  const profitFactor = totalLosses > 0 ? totalWins / totalLosses : totalWins > 0 ? 100 : 0;
  const averageWin = winningTrades > 0 ? totalWins / winningTrades : 0;
  const averageLoss = losingTrades > 0 ? totalLosses / losingTrades : 0;
  const riskRewardRatio = averageLoss > 0 ? averageWin / averageLoss : 0;
  const maxDrawdown = calculateMaxDrawdown(trades2, initialBalance);
  const sharpeRatio = calculateSharpeRatio(trades2, initialBalance);
  const sortinoRatio = calculateSortinoRatio(trades2, initialBalance);
  return {
    totalValue,
    totalCost,
    unrealizedPnL,
    realizedPnL,
    totalPnL,
    totalReturn,
    winRate,
    profitFactor,
    maxDrawdown,
    sharpeRatio,
    sortinoRatio,
    totalTrades,
    winningTrades,
    losingTrades,
    averageWin,
    averageLoss,
    riskRewardRatio
  };
}
async function calculatePositionMetrics(portfolioId, totalPortfolioValue) {
  const positions2 = await getPortfolioPositions(portfolioId);
  return positions2.filter((p) => p.status === "open").map((position) => {
    const quantity = Number(position.quantity);
    const entryPrice = Number(position.entryPrice);
    const currentPrice = Number(position.currentPrice);
    const value = quantity * currentPrice;
    const cost = quantity * entryPrice;
    const unrealizedPnL = Number(position.unrealizedPnL);
    const unrealizedReturn = cost > 0 ? unrealizedPnL / cost * 100 : 0;
    const weight = totalPortfolioValue > 0 ? value / totalPortfolioValue * 100 : 0;
    return {
      symbol: position.symbol,
      quantity,
      entryPrice,
      currentPrice,
      value,
      cost,
      unrealizedPnL,
      unrealizedReturn,
      weight
    };
  });
}
function calculateMaxDrawdown(trades2, initialBalance) {
  if (trades2.length === 0) return 0;
  let peak = initialBalance;
  let maxDrawdown = 0;
  let runningBalance = initialBalance;
  trades2.filter((t2) => t2.status === "closed").sort((a, b) => new Date(a.closedAt).getTime() - new Date(b.closedAt).getTime()).forEach((trade) => {
    runningBalance += Number(trade.pnl || 0);
    if (runningBalance > peak) {
      peak = runningBalance;
    }
    const drawdown = (peak - runningBalance) / peak * 100;
    if (drawdown > maxDrawdown) {
      maxDrawdown = drawdown;
    }
  });
  return maxDrawdown;
}
function calculateSharpeRatio(trades2, initialBalance) {
  if (trades2.length === 0) return 0;
  const returns = [];
  let runningBalance = initialBalance;
  trades2.filter((t2) => t2.status === "closed").forEach((trade) => {
    const pnl = Number(trade.pnl || 0);
    runningBalance += pnl;
    const returnPercent = pnl / runningBalance * 100;
    returns.push(returnPercent);
  });
  if (returns.length < 2) return 0;
  const avgReturn = returns.reduce((a, b) => a + b, 0) / returns.length;
  const variance = returns.reduce((sum, r) => sum + Math.pow(r - avgReturn, 2), 0) / returns.length;
  const stdDev = Math.sqrt(variance);
  if (stdDev === 0) return 0;
  const riskFreeRate = 2 / 252;
  const sharpeRatio = (avgReturn - riskFreeRate) / stdDev;
  return sharpeRatio;
}
function calculateSortinoRatio(trades2, initialBalance) {
  if (trades2.length === 0) return 0;
  const returns = [];
  let runningBalance = initialBalance;
  trades2.filter((t2) => t2.status === "closed").forEach((trade) => {
    const pnl = Number(trade.pnl || 0);
    runningBalance += pnl;
    const returnPercent = pnl / runningBalance * 100;
    returns.push(returnPercent);
  });
  if (returns.length < 2) return 0;
  const avgReturn = returns.reduce((a, b) => a + b, 0) / returns.length;
  const downside = returns.filter((r) => r < 0);
  if (downside.length === 0) return avgReturn > 0 ? 100 : 0;
  const downsideVariance = downside.reduce((sum, r) => sum + Math.pow(r - avgReturn, 2), 0) / downside.length;
  const downsideStdDev = Math.sqrt(downsideVariance);
  if (downsideStdDev === 0) return 0;
  const riskFreeRate = 2 / 252;
  const sortinoRatio = (avgReturn - riskFreeRate) / downsideStdDev;
  return sortinoRatio;
}

// server/services/marketDataService.ts
var MarketDataService = class {
  subscriptions = /* @__PURE__ */ new Map();
  priceCache = /* @__PURE__ */ new Map();
  /**
   * Subscribe to price updates for a symbol
   */
  subscribe(symbol, callback) {
    if (!this.subscriptions.has(symbol)) {
      this.subscriptions.set(symbol, /* @__PURE__ */ new Set());
    }
    this.subscriptions.get(symbol).add(callback);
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
  async publishUpdate(update) {
    this.priceCache.set(update.symbol, update);
    try {
      const marketDataRecord = {
        symbol: update.symbol,
        assetClass: update.assetClass,
        open: update.open.toString(),
        high: update.high.toString(),
        low: update.low.toString(),
        close: update.close.toString(),
        volume: update.volume.toString(),
        bid: update.bid?.toString(),
        ask: update.ask?.toString(),
        timestamp: update.timestamp
      };
      await saveMarketData(marketDataRecord);
    } catch (error) {
      console.error("[MarketDataService] Failed to save market data:", error);
    }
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
  getPrice(symbol) {
    return this.priceCache.get(symbol);
  }
  /**
   * Get all cached prices
   */
  getAllPrices() {
    return Array.from(this.priceCache.values());
  }
  /**
   * Get subscriber count for a symbol
   */
  getSubscriberCount(symbol) {
    return this.subscriptions.get(symbol)?.size ?? 0;
  }
  /**
   * Clear cache
   */
  clearCache() {
    this.priceCache.clear();
  }
};
var marketDataService = new MarketDataService();

// server/routers.ts
var appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true
      };
    })
  }),
  /**
   * Portfolio Management
   */
  portfolio: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      return getUserPortfolios(ctx.user.id);
    }),
    get: protectedProcedure.input(z2.object({ portfolioId: z2.number() })).query(async ({ input, ctx }) => {
      const portfolio = await getPortfolioById(input.portfolioId);
      if (!portfolio || portfolio.userId !== ctx.user.id) {
        throw new Error("Portfolio not found");
      }
      return portfolio;
    }),
    create: protectedProcedure.input(
      z2.object({
        name: z2.string().min(1),
        description: z2.string().optional(),
        initialBalance: z2.number().positive(),
        currency: z2.string().default("USD")
      })
    ).mutation(async ({ input, ctx }) => {
      return createPortfolio({
        userId: ctx.user.id,
        name: input.name,
        description: input.description,
        initialBalance: input.initialBalance.toString(),
        currentBalance: input.initialBalance.toString(),
        currency: input.currency,
        isPaperTrading: true
      });
    }),
    metrics: protectedProcedure.input(z2.object({ portfolioId: z2.number() })).query(async ({ input, ctx }) => {
      const portfolio = await getPortfolioById(input.portfolioId);
      if (!portfolio || portfolio.userId !== ctx.user.id) {
        throw new Error("Portfolio not found");
      }
      const metrics = await calculatePortfolioMetrics(
        input.portfolioId,
        Number(portfolio.initialBalance)
      );
      const positions2 = await calculatePositionMetrics(
        input.portfolioId,
        Number(portfolio.currentBalance)
      );
      return { metrics, positions: positions2 };
    }),
    positions: protectedProcedure.input(z2.object({ portfolioId: z2.number() })).query(async ({ input, ctx }) => {
      const portfolio = await getPortfolioById(input.portfolioId);
      if (!portfolio || portfolio.userId !== ctx.user.id) {
        throw new Error("Portfolio not found");
      }
      return getPortfolioPositions(input.portfolioId);
    }),
    openPositions: protectedProcedure.input(z2.object({ portfolioId: z2.number() })).query(async ({ input, ctx }) => {
      const portfolio = await getPortfolioById(input.portfolioId);
      if (!portfolio || portfolio.userId !== ctx.user.id) {
        throw new Error("Portfolio not found");
      }
      return getOpenPositions(input.portfolioId);
    }),
    trades: protectedProcedure.input(z2.object({ portfolioId: z2.number(), limit: z2.number().default(100) })).query(async ({ input, ctx }) => {
      const portfolio = await getPortfolioById(input.portfolioId);
      if (!portfolio || portfolio.userId !== ctx.user.id) {
        throw new Error("Portfolio not found");
      }
      return getPortfolioTrades(input.portfolioId, input.limit);
    })
  }),
  /**
   * Strategy Management
   */
  strategy: router({
    list: protectedProcedure.input(z2.object({ portfolioId: z2.number() })).query(async ({ input, ctx }) => {
      const portfolio = await getPortfolioById(input.portfolioId);
      if (!portfolio || portfolio.userId !== ctx.user.id) {
        throw new Error("Portfolio not found");
      }
      return getPortfolioStrategies(input.portfolioId);
    }),
    get: protectedProcedure.input(z2.object({ strategyId: z2.number() })).query(async ({ input, ctx }) => {
      const strategy = await getStrategyById(input.strategyId);
      if (!strategy) {
        throw new Error("Strategy not found");
      }
      const portfolio = await getPortfolioById(strategy.portfolioId);
      if (!portfolio || portfolio.userId !== ctx.user.id) {
        throw new Error("Unauthorized");
      }
      return strategy;
    }),
    create: protectedProcedure.input(
      z2.object({
        portfolioId: z2.number(),
        name: z2.string().min(1),
        description: z2.string().optional(),
        rules: z2.array(z2.any()),
        symbols: z2.array(z2.string()),
        timeframe: z2.enum(["1m", "5m", "15m", "1h", "4h", "1d"]).default("1h")
      })
    ).mutation(async ({ input, ctx }) => {
      const portfolio = await getPortfolioById(input.portfolioId);
      if (!portfolio || portfolio.userId !== ctx.user.id) {
        throw new Error("Portfolio not found");
      }
      return createStrategy({
        portfolioId: input.portfolioId,
        name: input.name,
        description: input.description,
        rules: input.rules,
        symbols: input.symbols,
        timeframe: input.timeframe,
        isActive: false,
        isBacktested: false
      });
    }),
    update: protectedProcedure.input(
      z2.object({
        strategyId: z2.number(),
        isActive: z2.boolean().optional(),
        rules: z2.array(z2.any()).optional(),
        symbols: z2.array(z2.string()).optional()
      })
    ).mutation(async ({ input, ctx }) => {
      const strategy = await getStrategyById(input.strategyId);
      if (!strategy) {
        throw new Error("Strategy not found");
      }
      const portfolio = await getPortfolioById(strategy.portfolioId);
      if (!portfolio || portfolio.userId !== ctx.user.id) {
        throw new Error("Unauthorized");
      }
      return updateStrategy(input.strategyId, {
        isActive: input.isActive,
        rules: input.rules,
        symbols: input.symbols
      });
    })
  }),
  /**
   * Market Data
   */
  market: router({
    price: publicProcedure.input(z2.object({ symbol: z2.string() })).query(async ({ input }) => {
      const cached = marketDataService.getPrice(input.symbol);
      if (cached) return cached;
      const data = await getLatestMarketData(input.symbol);
      return data;
    }),
    indicators: publicProcedure.input(z2.object({ symbol: z2.string(), timeframe: z2.string() })).query(async ({ input }) => {
      return getLatestIndicators(input.symbol, input.timeframe);
    }),
    sentiment: publicProcedure.input(z2.object({ symbol: z2.string() })).query(async ({ input }) => {
      return getLatestSentiment(input.symbol);
    }),
    subscriberCount: publicProcedure.input(z2.object({ symbol: z2.string() })).query(({ input }) => {
      return marketDataService.getSubscriberCount(input.symbol);
    })
  })
});

// server/_core/context.ts
async function createContext(opts) {
  let user = null;
  try {
    user = await sdk.authenticateRequest(opts.req);
  } catch (error) {
    user = null;
  }
  return {
    req: opts.req,
    res: opts.res,
    user
  };
}

// server/_core/vite.ts
import express from "express";
import fs from "fs";
import { nanoid } from "nanoid";
import path2 from "path";
import { createServer as createViteServer } from "vite";

// vite.config.ts
import { jsxLocPlugin } from "@builder.io/vite-plugin-jsx-loc";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import path from "path";
import { defineConfig } from "vite";
import { vitePluginManusRuntime } from "vite-plugin-manus-runtime";
var plugins = [react(), tailwindcss(), jsxLocPlugin(), vitePluginManusRuntime()];
var vite_config_default = defineConfig({
  plugins,
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "client", "src"),
      "@shared": path.resolve(import.meta.dirname, "shared"),
      "@assets": path.resolve(import.meta.dirname, "attached_assets")
    }
  },
  envDir: path.resolve(import.meta.dirname),
  root: path.resolve(import.meta.dirname, "client"),
  publicDir: path.resolve(import.meta.dirname, "client", "public"),
  build: {
    outDir: path.resolve(import.meta.dirname, "dist/public"),
    emptyOutDir: true
  },
  server: {
    host: true,
    allowedHosts: [
      ".manuspre.computer",
      ".manus.computer",
      ".manus-asia.computer",
      ".manuscomputer.ai",
      ".manusvm.computer",
      "localhost",
      "127.0.0.1"
    ],
    fs: {
      strict: true,
      deny: ["**/.*"]
    }
  }
});

// server/_core/vite.ts
async function setupVite(app, server) {
  const serverOptions = {
    middlewareMode: true,
    hmr: { server },
    allowedHosts: true
  };
  const vite = await createViteServer({
    ...vite_config_default,
    configFile: false,
    server: serverOptions,
    appType: "custom"
  });
  app.use(vite.middlewares);
  app.use("*", async (req, res, next) => {
    const url = req.originalUrl;
    try {
      const clientTemplate = path2.resolve(
        import.meta.dirname,
        "../..",
        "client",
        "index.html"
      );
      let template = await fs.promises.readFile(clientTemplate, "utf-8");
      template = template.replace(
        `src="/src/main.tsx"`,
        `src="/src/main.tsx?v=${nanoid()}"`
      );
      const page = await vite.transformIndexHtml(url, template);
      res.status(200).set({ "Content-Type": "text/html" }).end(page);
    } catch (e) {
      vite.ssrFixStacktrace(e);
      next(e);
    }
  });
}
function serveStatic(app) {
  const distPath = process.env.NODE_ENV === "development" ? path2.resolve(import.meta.dirname, "../..", "dist", "public") : path2.resolve(import.meta.dirname, "public");
  if (!fs.existsSync(distPath)) {
    console.error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`
    );
  }
  app.use(express.static(distPath));
  app.use("*", (_req, res) => {
    res.sendFile(path2.resolve(distPath, "index.html"));
  });
}

// server/_core/index.ts
function isPortAvailable(port) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.listen(port, () => {
      server.close(() => resolve(true));
    });
    server.on("error", () => resolve(false));
  });
}
async function findAvailablePort(startPort = 3e3) {
  for (let port = startPort; port < startPort + 20; port++) {
    if (await isPortAvailable(port)) {
      return port;
    }
  }
  throw new Error(`No available port found starting from ${startPort}`);
}
async function startServer() {
  const app = express2();
  const server = createServer(app);
  app.use(express2.json({ limit: "50mb" }));
  app.use(express2.urlencoded({ limit: "50mb", extended: true }));
  registerOAuthRoutes(app);
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext
    })
  );
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }
  const preferredPort = parseInt(process.env.PORT || "3000");
  const port = await findAvailablePort(preferredPort);
  if (port !== preferredPort) {
    console.log(`Port ${preferredPort} is busy, using port ${port} instead`);
  }
  server.listen(port, () => {
    console.log(`Server running on http://localhost:${port}/`);
  });
}
startServer().catch(console.error);
