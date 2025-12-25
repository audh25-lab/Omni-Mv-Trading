import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, protectedProcedure, router } from "./_core/trpc";
import { notificationRouter } from "./routers_notifications";
import { z } from "zod";
import {
  getUserPortfolios,
  getPortfolioById,
  createPortfolio,
  getPortfolioPositions,
  getOpenPositions,
  getPortfolioTrades,
  getPortfolioStrategies,
  createStrategy,
  getStrategyById,
  updateStrategy,
  getLatestMarketData,
  getLatestIndicators,
  getLatestSentiment,
} from "./db";
import { calculatePortfolioMetrics, calculatePositionMetrics } from "./services/portfolioAnalyticsService";
import { marketDataService } from "./services/marketDataService";

export const appRouter = router({
  system: systemRouter,

  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),

  /**
   * Portfolio Management
   */
  portfolio: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      return getUserPortfolios(ctx.user.id);
    }),

    get: protectedProcedure
      .input(z.object({ portfolioId: z.number() }))
      .query(async ({ input, ctx }) => {
        const portfolio = await getPortfolioById(input.portfolioId);
        if (!portfolio || portfolio.userId !== ctx.user.id) {
          throw new Error("Portfolio not found");
        }
        return portfolio;
      }),

    create: protectedProcedure
      .input(
        z.object({
          name: z.string().min(1),
          description: z.string().optional(),
          initialBalance: z.number().positive(),
          currency: z.string().default("USD"),
        })
      )
      .mutation(async ({ input, ctx }) => {
        return createPortfolio({
          userId: ctx.user.id,
          name: input.name,
          description: input.description,
          initialBalance: input.initialBalance.toString(),
          currentBalance: input.initialBalance.toString(),
          currency: input.currency,
          isPaperTrading: true,
        });
      }),

    metrics: protectedProcedure
      .input(z.object({ portfolioId: z.number() }))
      .query(async ({ input, ctx }) => {
        const portfolio = await getPortfolioById(input.portfolioId);
        if (!portfolio || portfolio.userId !== ctx.user.id) {
          throw new Error("Portfolio not found");
        }

        const metrics = await calculatePortfolioMetrics(
          input.portfolioId,
          Number(portfolio.initialBalance)
        );
        const positions = await calculatePositionMetrics(
          input.portfolioId,
          Number(portfolio.currentBalance)
        );

        return { metrics, positions };
      }),

    positions: protectedProcedure
      .input(z.object({ portfolioId: z.number() }))
      .query(async ({ input, ctx }) => {
        const portfolio = await getPortfolioById(input.portfolioId);
        if (!portfolio || portfolio.userId !== ctx.user.id) {
          throw new Error("Portfolio not found");
        }

        return getPortfolioPositions(input.portfolioId);
      }),

    openPositions: protectedProcedure
      .input(z.object({ portfolioId: z.number() }))
      .query(async ({ input, ctx }) => {
        const portfolio = await getPortfolioById(input.portfolioId);
        if (!portfolio || portfolio.userId !== ctx.user.id) {
          throw new Error("Portfolio not found");
        }

        return getOpenPositions(input.portfolioId);
      }),

    trades: protectedProcedure
      .input(z.object({ portfolioId: z.number(), limit: z.number().default(100) }))
      .query(async ({ input, ctx }) => {
        const portfolio = await getPortfolioById(input.portfolioId);
        if (!portfolio || portfolio.userId !== ctx.user.id) {
          throw new Error("Portfolio not found");
        }

        return getPortfolioTrades(input.portfolioId, input.limit);
      }),
  }),

  /**
   * Strategy Management
   */
  strategy: router({
    list: protectedProcedure
      .input(z.object({ portfolioId: z.number() }))
      .query(async ({ input, ctx }) => {
        const portfolio = await getPortfolioById(input.portfolioId);
        if (!portfolio || portfolio.userId !== ctx.user.id) {
          throw new Error("Portfolio not found");
        }

        return getPortfolioStrategies(input.portfolioId);
      }),

    get: protectedProcedure
      .input(z.object({ strategyId: z.number() }))
      .query(async ({ input, ctx }) => {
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

    create: protectedProcedure
      .input(
        z.object({
          portfolioId: z.number(),
          name: z.string().min(1),
          description: z.string().optional(),
          rules: z.array(z.any()),
          symbols: z.array(z.string()),
          timeframe: z.enum(["1m", "5m", "15m", "1h", "4h", "1d"]).default("1h"),
        })
      )
      .mutation(async ({ input, ctx }) => {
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
          isBacktested: false,
        });
      }),

    update: protectedProcedure
      .input(
        z.object({
          strategyId: z.number(),
          isActive: z.boolean().optional(),
          rules: z.array(z.any()).optional(),
          symbols: z.array(z.string()).optional(),
        })
      )
      .mutation(async ({ input, ctx }) => {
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
          symbols: input.symbols,
        });
      }),
  }),

  /**
   * Market Data
   */
  market: router({
    price: publicProcedure
      .input(z.object({ symbol: z.string() }))
      .query(async ({ input }) => {
        // First check cache
        const cached = marketDataService.getPrice(input.symbol);
        if (cached) return cached;

        // Fall back to database
        const data = await getLatestMarketData(input.symbol);
        return data;
      }),

    indicators: publicProcedure
      .input(z.object({ symbol: z.string(), timeframe: z.string() }))
      .query(async ({ input }) => {
        return getLatestIndicators(input.symbol, input.timeframe);
      }),

    sentiment: publicProcedure
      .input(z.object({ symbol: z.string() }))
      .query(async ({ input }) => {
        return getLatestSentiment(input.symbol);
      }),

    subscriberCount: publicProcedure
      .input(z.object({ symbol: z.string() }))
      .query(({ input }) => {
        return marketDataService.getSubscriberCount(input.symbol);
      }),
  }),

  /**
   * Notification Management
   */
  notification: notificationRouter,
});

export type AppRouter = typeof appRouter;
