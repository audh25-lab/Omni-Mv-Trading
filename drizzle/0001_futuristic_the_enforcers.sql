CREATE TABLE `backTestResults` (
	`id` int AUTO_INCREMENT NOT NULL,
	`strategyId` int NOT NULL,
	`startDate` timestamp NOT NULL,
	`endDate` timestamp NOT NULL,
	`initialBalance` decimal(18,2) NOT NULL,
	`finalBalance` decimal(18,2) NOT NULL,
	`totalReturn` decimal(8,2) NOT NULL,
	`totalTrades` int NOT NULL,
	`winningTrades` int NOT NULL,
	`losingTrades` int NOT NULL,
	`winRate` decimal(5,2) NOT NULL,
	`maxDrawdown` decimal(8,2) NOT NULL,
	`sharpeRatio` decimal(8,4),
	`sortinoRatio` decimal(8,4),
	`profitFactor` decimal(8,2),
	`tradeDetails` json,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `backTestResults_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `marketData` (
	`id` int AUTO_INCREMENT NOT NULL,
	`symbol` varchar(20) NOT NULL,
	`assetClass` enum('stock','forex','crypto','commodity') NOT NULL,
	`open` decimal(18,8) NOT NULL,
	`high` decimal(18,8) NOT NULL,
	`low` decimal(18,8) NOT NULL,
	`close` decimal(18,8) NOT NULL,
	`volume` decimal(20,2) NOT NULL,
	`bid` decimal(18,8),
	`ask` decimal(18,8),
	`timestamp` timestamp NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `marketData_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `portfolios` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`name` varchar(255) NOT NULL,
	`description` text,
	`initialBalance` decimal(18,2) NOT NULL,
	`currentBalance` decimal(18,2) NOT NULL,
	`currency` varchar(3) NOT NULL DEFAULT 'USD',
	`maxDrawdown` decimal(5,2) DEFAULT '20.00',
	`maxLeverage` decimal(5,2) DEFAULT '1.00',
	`riskPerTrade` decimal(5,2) DEFAULT '2.00',
	`isActive` boolean DEFAULT true,
	`isPaperTrading` boolean DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `portfolios_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `positions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`portfolioId` int NOT NULL,
	`symbol` varchar(20) NOT NULL,
	`assetClass` enum('stock','forex','crypto','commodity') NOT NULL,
	`quantity` decimal(18,8) NOT NULL,
	`entryPrice` decimal(18,8) NOT NULL,
	`currentPrice` decimal(18,8) NOT NULL,
	`unrealizedPnL` decimal(18,2) NOT NULL,
	`realizedPnL` decimal(18,2) DEFAULT '0.00',
	`stopLoss` decimal(18,8),
	`takeProfit` decimal(18,8),
	`status` enum('open','closed','pending') DEFAULT 'open',
	`openedAt` timestamp NOT NULL DEFAULT (now()),
	`closedAt` timestamp,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `positions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `sentimentData` (
	`id` int AUTO_INCREMENT NOT NULL,
	`symbol` varchar(20) NOT NULL,
	`newsScore` decimal(3,2),
	`socialScore` decimal(3,2),
	`overallScore` decimal(3,2),
	`source` varchar(50),
	`headline` text,
	`timestamp` timestamp NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `sentimentData_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `strategies` (
	`id` int AUTO_INCREMENT NOT NULL,
	`portfolioId` int NOT NULL,
	`name` varchar(255) NOT NULL,
	`description` text,
	`rules` json NOT NULL,
	`symbols` json NOT NULL,
	`timeframe` enum('1m','5m','15m','1h','4h','1d') DEFAULT '1h',
	`isActive` boolean DEFAULT false,
	`isBacktested` boolean DEFAULT false,
	`totalTrades` int DEFAULT 0,
	`winRate` decimal(5,2) DEFAULT '0.00',
	`profitFactor` decimal(8,2) DEFAULT '0.00',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `strategies_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `technicalIndicators` (
	`id` int AUTO_INCREMENT NOT NULL,
	`symbol` varchar(20) NOT NULL,
	`timeframe` enum('1m','5m','15m','1h','4h','1d') NOT NULL,
	`sma20` decimal(18,8),
	`sma50` decimal(18,8),
	`sma200` decimal(18,8),
	`ema12` decimal(18,8),
	`ema26` decimal(18,8),
	`rsi14` decimal(5,2),
	`macd` decimal(18,8),
	`macdSignal` decimal(18,8),
	`bbUpper` decimal(18,8),
	`bbMiddle` decimal(18,8),
	`bbLower` decimal(18,8),
	`obv` decimal(20,2),
	`timestamp` timestamp NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `technicalIndicators_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `trades` (
	`id` int AUTO_INCREMENT NOT NULL,
	`portfolioId` int NOT NULL,
	`strategyId` int,
	`symbol` varchar(20) NOT NULL,
	`assetClass` enum('stock','forex','crypto','commodity') NOT NULL,
	`orderType` enum('market','limit','stop','stop_limit') NOT NULL,
	`side` enum('buy','sell') NOT NULL,
	`quantity` decimal(18,8) NOT NULL,
	`entryPrice` decimal(18,8) NOT NULL,
	`exitPrice` decimal(18,8),
	`pnl` decimal(18,2),
	`pnlPercent` decimal(8,2),
	`commission` decimal(18,2) DEFAULT '0.00',
	`status` enum('pending','filled','cancelled','closed') DEFAULT 'pending',
	`openedAt` timestamp NOT NULL DEFAULT (now()),
	`closedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `trades_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `users` ADD `preferredTheme` enum('light','dark') DEFAULT 'dark';--> statement-breakpoint
ALTER TABLE `users` ADD `defaultPortfolioId` int;--> statement-breakpoint
CREATE INDEX `backTestResults_strategyId_idx` ON `backTestResults` (`strategyId`);--> statement-breakpoint
CREATE INDEX `marketData_symbol_idx` ON `marketData` (`symbol`);--> statement-breakpoint
CREATE INDEX `marketData_timestamp_idx` ON `marketData` (`timestamp`);--> statement-breakpoint
CREATE INDEX `portfolios_userId_idx` ON `portfolios` (`userId`);--> statement-breakpoint
CREATE INDEX `positions_portfolioId_idx` ON `positions` (`portfolioId`);--> statement-breakpoint
CREATE INDEX `positions_symbol_idx` ON `positions` (`symbol`);--> statement-breakpoint
CREATE INDEX `sentimentData_symbol_idx` ON `sentimentData` (`symbol`);--> statement-breakpoint
CREATE INDEX `sentimentData_timestamp_idx` ON `sentimentData` (`timestamp`);--> statement-breakpoint
CREATE INDEX `strategies_portfolioId_idx` ON `strategies` (`portfolioId`);--> statement-breakpoint
CREATE INDEX `technicalIndicators_symbol_timeframe_idx` ON `technicalIndicators` (`symbol`,`timeframe`);--> statement-breakpoint
CREATE INDEX `trades_portfolioId_idx` ON `trades` (`portfolioId`);--> statement-breakpoint
CREATE INDEX `trades_symbol_idx` ON `trades` (`symbol`);--> statement-breakpoint
CREATE INDEX `trades_status_idx` ON `trades` (`status`);