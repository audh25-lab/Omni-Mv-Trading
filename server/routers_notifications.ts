import { protectedProcedure, router } from "./_core/trpc";
import { z } from "zod";
import { notificationService } from "./services/notificationService";
import {
  getNotifications,
  getUnreadNotifications,
  getUnreadCount,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification,
  toggleNotificationPin,
  getNotificationPreferences,
  updateNotificationPreferences,
  getUserSubscriptions,
  createSubscription,
  deleteSubscription,
} from "./db_notifications";

/**
 * Notification tRPC Router
 */
export const notificationRouter = router({
  /**
   * Get all notifications for user
   */
  list: protectedProcedure
    .input(
      z.object({
        limit: z.number().default(50),
        offset: z.number().default(0),
      })
    )
    .query(async ({ input, ctx }) => {
      return getNotifications(ctx.user.id, input.limit, input.offset);
    }),

  /**
   * Get unread notifications
   */
  unread: protectedProcedure.query(async ({ ctx }) => {
    return getUnreadNotifications(ctx.user.id);
  }),

  /**
   * Get unread count
   */
  unreadCount: protectedProcedure.query(async ({ ctx }) => {
    return getUnreadCount(ctx.user.id);
  }),

  /**
   * Mark notification as read
   */
  markAsRead: protectedProcedure
    .input(z.object({ notificationId: z.number() }))
    .mutation(async ({ input, ctx }) => {
      await markNotificationAsRead(input.notificationId, ctx.user.id);
      return { success: true };
    }),

  /**
   * Mark all notifications as read
   */
  markAllAsRead: protectedProcedure.mutation(async ({ ctx }) => {
    await markAllNotificationsAsRead(ctx.user.id);
    return { success: true };
  }),

  /**
   * Delete notification
   */
  delete: protectedProcedure
    .input(z.object({ notificationId: z.number() }))
    .mutation(async ({ input, ctx }) => {
      await deleteNotification(input.notificationId, ctx.user.id);
      return { success: true };
    }),

  /**
   * Toggle notification pin
   */
  togglePin: protectedProcedure
    .input(z.object({ notificationId: z.number() }))
    .mutation(async ({ input, ctx }) => {
      await toggleNotificationPin(input.notificationId, ctx.user.id);
      return { success: true };
    }),

  /**
   * Get notification preferences
   */
  getPreferences: protectedProcedure.query(async ({ ctx }) => {
    return getNotificationPreferences(ctx.user.id);
  }),

  /**
   * Update notification preferences
   */
  updatePreferences: protectedProcedure
    .input(
      z.object({
        tradeExecutedEnabled: z.boolean().optional(),
        priceAlertEnabled: z.boolean().optional(),
        riskAlertEnabled: z.boolean().optional(),
        strategyAlertEnabled: z.boolean().optional(),
        sentimentAlertEnabled: z.boolean().optional(),
        portfolioAlertEnabled: z.boolean().optional(),
        systemAlertEnabled: z.boolean().optional(),
        emailNotificationsEnabled: z.boolean().optional(),
        pushNotificationsEnabled: z.boolean().optional(),
        inAppNotificationsEnabled: z.boolean().optional(),
        batchNotifications: z.boolean().optional(),
        batchIntervalMinutes: z.number().optional(),
        quietHoursEnabled: z.boolean().optional(),
        quietHoursStart: z.string().optional(),
        quietHoursEnd: z.string().optional(),
        soundEnabled: z.boolean().optional(),
        vibrationEnabled: z.boolean().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      await updateNotificationPreferences(ctx.user.id, input);
      return { success: true };
    }),

  /**
   * Get user subscriptions
   */
  getSubscriptions: protectedProcedure.query(async ({ ctx }) => {
    return getUserSubscriptions(ctx.user.id);
  }),

  /**
   * Create price alert subscription
   */
  createPriceAlert: protectedProcedure
    .input(
      z.object({
        symbol: z.string(),
        priceThreshold: z.number(),
        condition: z.enum(["above", "below"]),
      })
    )
    .mutation(async ({ input, ctx }) => {
      await createSubscription({
        userId: ctx.user.id,
        subscriptionType: "symbol_price",
        targetSymbol: input.symbol,
        parameters: {
          priceThreshold: input.priceThreshold,
          condition: input.condition,
        },
        isActive: true,
      });
      return { success: true };
    }),

  /**
   * Create portfolio threshold subscription
   */
  createPortfolioThreshold: protectedProcedure
    .input(
      z.object({
        portfolioId: z.number(),
        threshold: z.number(),
        type: z.enum(["profit", "loss", "drawdown"]),
      })
    )
    .mutation(async ({ input, ctx }) => {
      await createSubscription({
        userId: ctx.user.id,
        subscriptionType: "portfolio_threshold",
        targetPortfolioId: input.portfolioId,
        parameters: {
          threshold: input.threshold,
          type: input.type,
        },
        isActive: true,
      });
      return { success: true };
    }),

  /**
   * Delete subscription
   */
  deleteSubscription: protectedProcedure
    .input(z.object({ subscriptionId: z.number() }))
    .mutation(async ({ input, ctx }) => {
      await deleteSubscription(input.subscriptionId, ctx.user.id);
      return { success: true };
    }),
});
