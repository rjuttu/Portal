CREATE TABLE `feedback` (
	`id` text PRIMARY KEY NOT NULL,
	`created` integer NOT NULL,
	`kind` text NOT NULL,
	`answers` text NOT NULL
);
