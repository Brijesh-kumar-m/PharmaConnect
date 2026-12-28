CREATE TABLE `pc_accounts` (
	`id` text PRIMARY KEY NOT NULL,
	`lang` text NOT NULL,
	`selected` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `pc_audit` (
	`id` text PRIMARY KEY NOT NULL,
	`store` text NOT NULL,
	`actor` text NOT NULL,
	`event` text NOT NULL,
	`created` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `pc_documents` (
	`store` text PRIMARY KEY NOT NULL,
	`content` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `pc_inventory` (
	`store` text NOT NULL,
	`id` text NOT NULL,
	`data` text NOT NULL,
	PRIMARY KEY(`store`, `id`)
);
--> statement-breakpoint
CREATE TABLE `pc_limits` (
	`id` text PRIMARY KEY NOT NULL,
	`hits` integer NOT NULL,
	`minute` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `pc_members` (
	`store` text NOT NULL,
	`email` text NOT NULL,
	`role` text NOT NULL,
	PRIMARY KEY(`store`, `email`)
);
--> statement-breakpoint
CREATE TABLE `pc_pharmacies` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`slug` text NOT NULL,
	`data` text NOT NULL,
	`rev` integer NOT NULL,
	`stamp` text NOT NULL,
	`live` text,
	`active` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `pc_pharmacies_slug_unique` ON `pc_pharmacies` (`slug`);--> statement-breakpoint
CREATE TABLE `pc_versions` (
	`id` text PRIMARY KEY NOT NULL,
	`store` text NOT NULL,
	`data` text NOT NULL,
	`reviewer` text NOT NULL,
	`published` text NOT NULL
);
