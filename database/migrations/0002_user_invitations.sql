CREATE TABLE `user_invitations` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`token_digest` text NOT NULL,
	`created_at` integer NOT NULL,
	`expires_at` integer NOT NULL,
	`consumed_at` integer,
	`revoked_at` integer,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "user_invitations_expiry_after_creation" CHECK("user_invitations"."expires_at" > "user_invitations"."created_at")
);
--> statement-breakpoint
CREATE UNIQUE INDEX `user_invitations_token_digest_unique` ON `user_invitations` (`token_digest`);