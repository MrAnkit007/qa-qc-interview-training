ALTER TABLE `jobs` ADD COLUMN `full_description` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `jobs` ADD COLUMN `description_source` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `jobs` ADD COLUMN `description_fetched_at` integer;
