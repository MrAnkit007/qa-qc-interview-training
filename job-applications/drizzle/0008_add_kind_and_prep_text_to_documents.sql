ALTER TABLE `documents` ADD COLUMN `kind` text DEFAULT 'application' NOT NULL;
--> statement-breakpoint
ALTER TABLE `documents` ADD COLUMN `prep_text` text DEFAULT '' NOT NULL;
