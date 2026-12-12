ALTER TABLE `profiles` ADD COLUMN `industry_focus` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `profiles` ADD COLUMN `excluded_industries` text DEFAULT '' NOT NULL;
