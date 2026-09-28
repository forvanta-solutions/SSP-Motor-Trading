CREATE TABLE `totp_enrollment_challenges` (
	`user_id` text PRIMARY KEY NOT NULL,
	`token_digest` text NOT NULL,
	`created_at` integer NOT NULL,
	`expires_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "totp_enrollment_challenges_valid_expiry" CHECK("totp_enrollment_challenges"."expires_at" > "totp_enrollment_challenges"."created_at")
);
--> statement-breakpoint
CREATE UNIQUE INDEX `totp_enrollment_challenges_digest_unique` ON `totp_enrollment_challenges` (`token_digest`);