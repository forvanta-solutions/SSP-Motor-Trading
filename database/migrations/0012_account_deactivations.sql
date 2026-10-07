CREATE TABLE `account_deactivations` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`actor_id` text NOT NULL,
	`reason` text NOT NULL,
	`deactivated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`actor_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "account_deactivations_reason_required" CHECK(length(trim("account_deactivations"."reason")) > 0)
);
--> statement-breakpoint
CREATE INDEX `account_deactivations_user_time_idx` ON `account_deactivations` (`user_id`,`deactivated_at`);