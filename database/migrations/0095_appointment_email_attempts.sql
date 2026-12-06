CREATE TABLE `appointment_email_attempts` (
	`id` text PRIMARY KEY NOT NULL,
	`decision_id` text NOT NULL,
	`requested_by` text NOT NULL,
	`requested_at` integer NOT NULL,
	`status` text NOT NULL,
	`provider_message_id` text,
	`resolved_at` integer,
	FOREIGN KEY (`decision_id`) REFERENCES `appointment_decisions`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`requested_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "appointment_email_attempts_status_valid" CHECK("appointment_email_attempts"."status" IN ('claimed', 'accepted', 'uncertain')),
	CONSTRAINT "appointment_email_attempts_acceptance_valid" CHECK(
    ("appointment_email_attempts"."status" = 'accepted' AND COALESCE(length(trim("appointment_email_attempts"."provider_message_id")), 0) > 0 AND "appointment_email_attempts"."resolved_at" IS NOT NULL)
    OR ("appointment_email_attempts"."status" = 'claimed' AND "appointment_email_attempts"."provider_message_id" IS NULL AND "appointment_email_attempts"."resolved_at" IS NULL)
    OR ("appointment_email_attempts"."status" = 'uncertain' AND "appointment_email_attempts"."provider_message_id" IS NULL AND "appointment_email_attempts"."resolved_at" IS NOT NULL)
  )
);
--> statement-breakpoint
CREATE UNIQUE INDEX `appointment_email_attempts_decision_unique` ON `appointment_email_attempts` (`decision_id`);