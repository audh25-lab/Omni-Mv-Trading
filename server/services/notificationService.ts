import { eq, and, desc, lte } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import {
  notifications,
  notificationPreferences,
  notificationSubscriptions,
  InsertNotification,
  InsertNotificationPreference,
  InsertNotificationSubscription,
} from "../../drizzle/schema";
import { getDb } from "../db";

/**
 * Notification Service
 * Handles creation, delivery, and management of notifications
 */

interface NotificationPayload {
  userId: number;
  type: "trade_executed" | "price_alert" | "risk_alert" | "strategy_alert" | "sentiment_alert" | "portfolio_alert" | "system_alert";
  title: string;
  message: string;
  priority?: "low" | "medium" | "high" | "critical";
  relatedEntityType?: "trade" | "position" | "strategy" | "portfolio" | "market_data";
  relatedEntityId?: number;
  metadata?: Record<string, any>;
}

class NotificationService {
  private subscribers: Map<number, Set<(notification: any) => void>> = new Map();

  /**
   * Create and send a notification
   */
  async createNotification(payload: NotificationPayload): Promise<void> {
    const db = await getDb();
    if (!db) {
      console.warn("[NotificationService] Database not available");
      return;
    }

    try {
      // Check user preferences
      const prefs = await this.getUserPreferences(payload.userId);
      if (!prefs || !this.isNotificationTypeEnabled(prefs, payload.type)) {
        return;
      }

      // Create notification
      const notification: InsertNotification = {
        userId: payload.userId,
        type: payload.type,
        title: payload.title,
        message: payload.message,
        priority: payload.priority || "medium",
        relatedEntityType: payload.relatedEntityType,
        relatedEntityId: payload.relatedEntityId,
        metadata: payload.metadata,
        sentViaInApp: prefs.inAppNotificationsEnabled,
        sentViaEmail: prefs.emailNotificationsEnabled,
        sentViaPush: prefs.pushNotificationsEnabled,
      };

      const result = await db.insert(notifications).values(notification);

      // Broadcast to subscribers
      const subscribers = this.subscribers.get(payload.userId);
      if (subscribers) {
        subscribers.forEach((callback) => {
          try {
            callback(notification);
          } catch (error) {
            console.error("[NotificationService] Subscriber callback error:", error);
          }
        });
      }
    } catch (error) {
      console.error("[NotificationService] Failed to create notification:", error);
    }
  }

  /**
   * Get user notifications
   */
  async getUserNotifications(userId: number, limit: number = 50, offset: number = 0) {
    const db = await getDb();
    if (!db) return [];

    return db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt))
      .limit(limit)
      .offset(offset);
  }

  /**
   * Get unread notification count
   */
  async getUnreadCount(userId: number): Promise<number> {
    const db = await getDb();
    if (!db) return 0;

    const result = await db
      .select({ count: notifications.id })
      .from(notifications)
      .where(and(eq(notifications.userId, userId), eq(notifications.isRead, false)));

    return result.length > 0 ? result.length : 0;
  }

  /**
   * Mark notification as read
   */
  async markAsRead(notificationId: number, userId: number): Promise<void> {
    const db = await getDb();
    if (!db) return;

    await db
      .update(notifications)
      .set({ isRead: true, readAt: new Date() })
      .where(and(eq(notifications.id, notificationId), eq(notifications.userId, userId)));
  }

  /**
   * Mark all notifications as read
   */
  async markAllAsRead(userId: number): Promise<void> {
    const db = await getDb();
    if (!db) return;

    await db
      .update(notifications)
      .set({ isRead: true, readAt: new Date() })
      .where(and(eq(notifications.userId, userId), eq(notifications.isRead, false)));
  }

  /**
   * Delete notification
   */
  async deleteNotification(notificationId: number, userId: number): Promise<void> {
    const db = await getDb();
    if (!db) return;

    // Soft delete by setting expiresAt to now
    await db
      .update(notifications)
      .set({ expiresAt: new Date() })
      .where(and(eq(notifications.id, notificationId), eq(notifications.userId, userId)));
  }

  /**
   * Pin/unpin notification
   */
  async togglePin(notificationId: number, userId: number): Promise<void> {
    const db = await getDb();
    if (!db) return;

    const notification = await db
      .select()
      .from(notifications)
      .where(and(eq(notifications.id, notificationId), eq(notifications.userId, userId)))
      .limit(1);

    if (notification.length > 0) {
      await db
        .update(notifications)
        .set({ isPinned: !notification[0].isPinned })
        .where(eq(notifications.id, notificationId));
    }
  }

  /**
   * Get or create user preferences
   */
  async getUserPreferences(userId: number) {
    const db = await getDb();
    if (!db) return null;

    let prefs = await db
      .select()
      .from(notificationPreferences)
      .where(eq(notificationPreferences.userId, userId))
      .limit(1);

    if (prefs.length === 0) {
      // Create default preferences
      const defaultPrefs: InsertNotificationPreference = {
        userId,
        tradeExecutedEnabled: true,
        priceAlertEnabled: true,
        riskAlertEnabled: true,
        strategyAlertEnabled: true,
        sentimentAlertEnabled: true,
        portfolioAlertEnabled: true,
        systemAlertEnabled: true,
        emailNotificationsEnabled: false,
        pushNotificationsEnabled: true,
        inAppNotificationsEnabled: true,
        soundEnabled: true,
        vibrationEnabled: true,
      };

      await db.insert(notificationPreferences).values(defaultPrefs);
      prefs = await db
        .select()
        .from(notificationPreferences)
        .where(eq(notificationPreferences.userId, userId))
        .limit(1);
    }

    return prefs.length > 0 ? prefs[0] : null;
  }

  /**
   * Update user preferences
   */
  async updatePreferences(userId: number, updates: Partial<typeof notificationPreferences.$inferInsert>): Promise<void> {
    const db = await getDb();
    if (!db) return;

    await db
      .update(notificationPreferences)
      .set(updates)
      .where(eq(notificationPreferences.userId, userId));
  }

  /**
   * Subscribe to real-time notifications
   */
  subscribe(userId: number, callback: (notification: any) => void): () => void {
    if (!this.subscribers.has(userId)) {
      this.subscribers.set(userId, new Set());
    }

    this.subscribers.get(userId)!.add(callback);

    // Return unsubscribe function
    return () => {
      const subs = this.subscribers.get(userId);
      if (subs) {
        subs.delete(callback);
        if (subs.size === 0) {
          this.subscribers.delete(userId);
        }
      }
    };
  }

  /**
   * Create price alert subscription
   */
  async createPriceAlertSubscription(
    userId: number,
    symbol: string,
    parameters: { priceThreshold: number; condition: "above" | "below" }
  ): Promise<void> {
    const db = await getDb();
    if (!db) return;

    const subscription: InsertNotificationSubscription = {
      userId,
      subscriptionType: "symbol_price",
      targetSymbol: symbol,
      parameters,
      isActive: true,
    };

    await db.insert(notificationSubscriptions).values(subscription);
  }

  /**
   * Get user subscriptions
   */
  async getUserSubscriptions(userId: number) {
    const db = await getDb();
    if (!db) return [];

    return db
      .select()
      .from(notificationSubscriptions)
      .where(and(eq(notificationSubscriptions.userId, userId), eq(notificationSubscriptions.isActive, true)));
  }

  /**
   * Clean up expired notifications
   */
  async cleanupExpiredNotifications(): Promise<void> {
    const db = await getDb();
    if (!db) return;

    try {
      // Delete notifications that have expired
      const now = new Date();
      const result = await db
        .select()
        .from(notifications)
        .where(and(lte(notifications.expiresAt, now)));

      if (result.length > 0) {
        const ids = result.map((n) => n.id);
        // Delete in batches
        for (const id of ids) {
          await db.delete(notifications).where(eq(notifications.id, id));
        }
      }
    } catch (error) {
      console.error("[NotificationService] Failed to cleanup expired notifications:", error);
    }
  }

  /**
   * Check if notification type is enabled for user
   */
  private isNotificationTypeEnabled(
    prefs: typeof notificationPreferences.$inferSelect,
    type: string
  ): boolean {
    const typeMap: Record<string, keyof typeof prefs> = {
      trade_executed: "tradeExecutedEnabled",
      price_alert: "priceAlertEnabled",
      risk_alert: "riskAlertEnabled",
      strategy_alert: "strategyAlertEnabled",
      sentiment_alert: "sentimentAlertEnabled",
      portfolio_alert: "portfolioAlertEnabled",
      system_alert: "systemAlertEnabled",
    };

    const key = typeMap[type];
    return key ? (prefs[key] as boolean) : true;
  }
}

export const notificationService = new NotificationService();

/**
 * Cleanup job - run periodically to clean up expired notifications
 */
export async function startNotificationCleanupJob(intervalMs: number = 3600000): Promise<() => void> {
  const interval = setInterval(async () => {
    await notificationService.cleanupExpiredNotifications();
  }, intervalMs);

  return () => clearInterval(interval);
}
