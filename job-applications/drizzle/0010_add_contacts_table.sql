CREATE TABLE `contacts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`title` text DEFAULT '' NOT NULL,
	`company` text DEFAULT '' NOT NULL,
	`location` text DEFAULT '' NOT NULL,
	`email` text DEFAULT '' NOT NULL,
	`linkedin_url` text DEFAULT '' NOT NULL,
	`apollo_id` text DEFAULT '' NOT NULL,
	`source` text DEFAULT '' NOT NULL,
	`found_at` integer NOT NULL,
	`email_sent` integer DEFAULT false NOT NULL,
	`email_sent_date` text DEFAULT '' NOT NULL,
	`replied` integer DEFAULT false NOT NULL,
	`replied_date` text DEFAULT '' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
