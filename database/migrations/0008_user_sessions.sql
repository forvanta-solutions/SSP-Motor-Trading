CREATE TABLE `user_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`token_digest` text NOT NULL,
	`created_at` integer NOT NULL,
	`expires_at` integer NOT NULL,
	`mfa_verified_at` integer,
	`revoked_at` integer,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "user_sessions_fixed_lifetime" CHECK("user_sessions"."expires_at" - "user_sessions"."created_at" = 28800000)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `user_sessions_token_digest_unique` ON `user_sessions` (`token_digest`);--> statement-breakpoint
CREATE INDEX `user_sessions_user_id_idx` ON `user_sessions` (`user_id`);