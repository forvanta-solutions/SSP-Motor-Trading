CREATE TABLE `password_reset_email_retry_authorizations` (
	`attempt_id` text PRIMARY KEY NOT NULL,
	`authorized_by` text NOT NULL,
	`authorized_at` integer NOT NULL,
	`reason` text NOT NULL,
	`provider_evidence_reference` text NOT NULL,
	`used_at` integer,
	FOREIGN KEY (`attempt_id`) REFERENCES `password_reset_email_attempts`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`authorized_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "password_reset_email_retry_authorizations_reason_valid" CHECK(length(trim("password_reset_email_retry_authorizations"."reason")) BETWEEN 1 AND 500),
	CONSTRAINT "password_reset_email_retry_authorizations_evidence_valid" CHECK(length(trim("password_reset_email_retry_authorizations"."provider_evidence_reference")) BETWEEN 1 AND 200)
);
--> statement-breakpoint
ALTER TABLE `password_reset_email_attempts` ADD `user_id` text REFERENCES users(id);