import { int, mysqlEnum, mysqlTable, text, timestamp, varchar, boolean, json, index } from "drizzle-orm/mysql-core";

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
  metadata: json("metadata"), // Additional data like symbol, price, etc.
  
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
  quietHoursStart: varchar("quietHoursStart", { length: 5 }), // HH:MM format
  quietHoursEnd: varchar("quietHoursEnd", { length: 5 }), // HH:MM format
  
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
  parameters: json("parameters"), // e.g., { priceThreshold: 100, condition: "above" }
  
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
