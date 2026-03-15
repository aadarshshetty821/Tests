CREATE TABLE `actualOutputDetails` (
	`id` int AUTO_INCREMENT NOT NULL,
	`outputId` int NOT NULL,
	`projectId` int NOT NULL,
	`machineId` int NOT NULL,
	`actualSheets` int NOT NULL,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `actualOutputDetails_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `actualOutputs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`outputDate` date NOT NULL,
	`uploadedBy` int NOT NULL,
	`fileUrl` text,
	`fileKey` text,
	`uploadMethod` enum('file_upload','manual_entry') NOT NULL,
	`uploadedAt` timestamp NOT NULL DEFAULT (now()),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `actualOutputs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `cuttingListDetails` (
	`id` int AUTO_INCREMENT NOT NULL,
	`cuttingListId` int NOT NULL,
	`machineId` int NOT NULL,
	`sheetsRequired` int NOT NULL,
	`description` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `cuttingListDetails_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `cuttingLists` (
	`id` int AUTO_INCREMENT NOT NULL,
	`projectId` int NOT NULL,
	`fileName` varchar(255) NOT NULL,
	`fileUrl` text NOT NULL,
	`fileKey` text NOT NULL,
	`totalSheets` int NOT NULL DEFAULT 0,
	`uploadedBy` int NOT NULL,
	`uploadedAt` timestamp NOT NULL DEFAULT (now()),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `cuttingLists_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `machines` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(100) NOT NULL,
	`type` enum('CNC1','CNC2','Beamsaw','Edgebanding') NOT NULL,
	`status` enum('active','inactive','maintenance') NOT NULL DEFAULT 'active',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `machines_id` PRIMARY KEY(`id`),
	CONSTRAINT `machines_name_unique` UNIQUE(`name`)
);
--> statement-breakpoint
CREATE TABLE `productionPlanDetails` (
	`id` int AUTO_INCREMENT NOT NULL,
	`planId` int NOT NULL,
	`projectId` int NOT NULL,
	`machineId` int NOT NULL,
	`targetSheets` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `productionPlanDetails_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `productionPlans` (
	`id` int AUTO_INCREMENT NOT NULL,
	`planDate` date NOT NULL,
	`status` enum('draft','active','completed','cancelled') NOT NULL DEFAULT 'draft',
	`createdBy` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `productionPlans_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `projectProgress` (
	`id` int AUTO_INCREMENT NOT NULL,
	`projectId` int NOT NULL,
	`totalPlannedSheets` int NOT NULL DEFAULT 0,
	`totalActualSheets` int NOT NULL DEFAULT 0,
	`completionPercentage` decimal(5,2) NOT NULL DEFAULT '0',
	`lastUpdated` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `projectProgress_id` PRIMARY KEY(`id`),
	CONSTRAINT `projectProgress_projectId_unique` UNIQUE(`projectId`)
);
--> statement-breakpoint
CREATE TABLE `projects` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(255) NOT NULL,
	`description` text,
	`type` enum('kitchen','wardrobe','loose_furniture') NOT NULL,
	`status` enum('planning','in_progress','completed','on_hold') NOT NULL DEFAULT 'planning',
	`createdBy` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `projects_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `users` MODIFY COLUMN `role` enum('user','admin','factory_head','operator','management') NOT NULL DEFAULT 'user';