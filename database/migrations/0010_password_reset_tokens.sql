CREATE TABLE `password_reset_tokens` (
	`user_id` text PRIMARY KEY NOT NULL,
	`token_digest` text NOT NULL,
	`created_at` integer NOT NULL,
	`expires_at` integer NOT NULL,
	`consumed_at` integer,
	`redemption_id` text,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "password_reset_tokens_fixed_lifetime" CHECK("password_reset_tokens"."expires_at" - "password_reset_tokens"."created_at" = 3600000),
	CONSTRAINT "password_reset_tokens_consumption_complete" CHECK(("password_reset_tokens"."consumed_at" IS NULL) = ("password_reset_tokens"."redemption_id" IS NULL))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `password_reset_tokens_digest_unique` ON `password_reset_tokens` (`token_digest`);--> statement-breakpoint
CREATE UNIQUE INDEX `password_reset_tokens_redemption_unique` ON `password_reset_tokens` (`redemption_id`);