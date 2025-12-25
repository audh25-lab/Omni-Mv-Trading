CREATE TABLE `notificationPreferences` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`tradeExecutedEnabled` boolean DEFAULT true,
	`priceAlertEnabled` boolean DEFAULT true,
	`riskAlertEnabled` boolean DEFAULT true,
	`strategyAlertEnabled` boolean DEFAULT true,
	`sentimentAlertEnabled` boolean DEFAULT true,
	`portfolioAlertEnabled` boolean DEFAULT true,
	`systemAlertEnabled` boolean DEFAULT true,
	`emailNotificationsEnabled` boolean DEFAULT false,
	`pushNotificationsEnabled` boolean DEFAULT true,
	`inAppNotificationsEnabled` boolean DEFAULT true,
	`batchNotifications` boolean DEFAULT false,
	`batchIntervalMinutes` int DEFAULT 60,
	`quietHoursEnabled` boolean DEFAULT false,
	`quietHoursStart` varchar(5),
	`quietHoursEnd` varchar(5),
	`retentionDays` int DEFAULT 30,
	`soundEnabled` boolean DEFAULT true,
	`vibrationEnabled` boolean DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `notificationPreferences_id` PRIMARY KEY(`id`),
	CONSTRAINT `notificationPreferences_userId_unique` UNIQUE(`userId`)
);
--> statement-breakpoint
CREATE TABLE `notificationSubscriptions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`subscriptionType` enum('symbol_price','portfolio_threshold','strategy_performance','market_event') NOT NULL,
	`targetSymbol` varchar(20),
	`targetPortfolioId` int,
	`targetStrategyId` int,
	`parameters` json,
	`isActive` boolean DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `notificationSubscriptions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `notifications` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`type` enum('trade_executed','price_alert','risk_alert','strategy_alert','sentiment_alert','portfolio_alert','system_alert') NOT NULL,
	`title` varchar(255) NOT NULL,
	`message` text NOT NULL,
	`relatedEntityType` enum('trade','position','strategy','portfolio','market_data'),
	`relatedEntityId` int,
	`metadata` json,
	`isRead` boolean DEFAULT false,
	`isPinned` boolean DEFAULT false,
	`priority` enum('low','medium','high','critical') DEFAULT 'medium',
	`sentViaEmail` boolean DEFAULT false,
	`sentViaPush` boolean DEFAULT false,
	`sentViaInApp` boolean DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`readAt` timestamp,
	`expiresAt` timestamp,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `notifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `notificationPreferences_userId_idx` ON `notificationPreferences` (`userId`);--> statement-breakpoint
CREATE INDEX `notificationSubscriptions_userId_idx` ON `notificationSubscriptions` (`userId`);--> statement-breakpoint
CREATE INDEX `notificationSubscriptions_subscriptionType_idx` ON `notificationSubscriptions` (`subscriptionType`);--> statement-breakpoint
CREATE INDEX `notifications_userId_idx` ON `notifications` (`userId`);--> statement-breakpoint
CREATE INDEX `notifications_type_idx` ON `notifications` (`type`);--> statement-breakpoint
CREATE INDEX `notifications_isRead_idx` ON `notifications` (`isRead`);--> statement-breakpoint
CREATE INDEX `notifications_createdAt_idx` ON `notifications` (`createdAt`);