CREATE TABLE `account_phone_changes` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`previous_phone` text NOT NULL,
	`new_phone` text NOT NULL,
	`changed_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `account_phone_changes_user_time_idx` ON `account_phone_changes` (`user_id`,`changed_at`);