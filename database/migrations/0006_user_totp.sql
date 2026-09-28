CREATE TABLE `user_totp` (
	`user_id` text PRIMARY KEY NOT NULL,
	`encrypted_secret` text NOT NULL,
	`confirmed_at` integer,
	`last_accepted_step` integer,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "user_totp_confirmation_complete" CHECK(("user_totp"."confirmed_at" IS NULL) = ("user_totp"."last_accepted_step" IS NULL))
);
