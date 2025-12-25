import { eq, and, desc } from "drizzle-orm";
import { notifications, notificationPreferences, notificationSubscriptions } from "../drizzle/schema";
import { getDb } from "./db";

/**
 * Notification database helpers
 */

export async function getNotifications(userId: number, limit: number = 50, offset: number = 0) {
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

export async function getUnreadNotifications(userId: number) {
  const db = await getDb();
  if (!db) return [];

  return db
    .select()
    .from(notifications)
    .where(and(eq(notifications.userId, userId), eq(notifications.isRead, false)))
    .orderBy(desc(notifications.createdAt));
}

export async function getUnreadCount(userId: number): Promise<number> {
  const db = await getDb();
  if (!db) return 0;

  const result = await db
    .select()
    .from(notifications)
    .where(and(eq(notifications.userId, userId), eq(notifications.isRead, false)));

  return result.length;
}

export async function markNotificationAsRead(notificationId: number, userId: number) {
  const db = await getDb();
  if (!db) return;

  return db
    .update(notifications)
    .set({ isRead: true, readAt: new Date() })
    .where(and(eq(notifications.id, notificationId), eq(notifications.userId, userId)));
}

export async function markAllNotificationsAsRead(userId: number) {
  const db = await getDb();
  if (!db) return;

  return db
    .update(notifications)
    .set({ isRead: true, readAt: new Date() })
    .where(and(eq(notifications.userId, userId), eq(notifications.isRead, false)));
}

export async function deleteNotification(notificationId: number, userId: number) {
  const db = await getDb();
  if (!db) return;

  return db
    .update(notifications)
    .set({ expiresAt: new Date() })
    .where(and(eq(notifications.id, notificationId), eq(notifications.userId, userId)));
}

export async function toggleNotificationPin(notificationId: number, userId: number) {
  const db = await getDb();
  if (!db) return;

  const notification = await db
    .select()
    .from(notifications)
    .where(and(eq(notifications.id, notificationId), eq(notifications.userId, userId)))
    .limit(1);

  if (notification.length > 0) {
    return db
      .update(notifications)
      .set({ isPinned: !notification[0].isPinned })
      .where(eq(notifications.id, notificationId));
  }
}

export async function getNotificationPreferences(userId: number) {
  const db = await getDb();
  if (!db) return null;

  const result = await db
    .select()
    .from(notificationPreferences)
    .where(eq(notificationPreferences.userId, userId))
    .limit(1);

  return result.length > 0 ? result[0] : null;
}

export async function updateNotificationPreferences(
  userId: number,
  updates: Partial<typeof notificationPreferences.$inferInsert>
) {
  const db = await getDb();
  if (!db) return;

  return db
    .update(notificationPreferences)
    .set(updates)
    .where(eq(notificationPreferences.userId, userId));
}

export async function getUserSubscriptions(userId: number) {
  const db = await getDb();
  if (!db) return [];

  return db
    .select()
    .from(notificationSubscriptions)
    .where(and(eq(notificationSubscriptions.userId, userId), eq(notificationSubscriptions.isActive, true)));
}

export async function createSubscription(data: typeof notificationSubscriptions.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  return db.insert(notificationSubscriptions).values(data);
}

export async function deleteSubscription(subscriptionId: number, userId: number) {
  const db = await getDb();
  if (!db) return;

  return db
    .update(notificationSubscriptions)
    .set({ isActive: false })
    .where(and(eq(notificationSubscriptions.id, subscriptionId), eq(notificationSubscriptions.userId, userId)));
}
