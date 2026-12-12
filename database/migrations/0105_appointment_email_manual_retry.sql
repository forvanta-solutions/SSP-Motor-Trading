CREATE TABLE `appointment_email_retry_authorizations` (
	`id` text PRIMARY KEY NOT NULL,
	`attempt_id` text NOT NULL,
	`authorized_by` text NOT NULL,
	`authorized_at` integer NOT NULL,
	`reason` text NOT NULL,
	`provider_evidence_reference` text NOT NULL,
	FOREIGN KEY (`attempt_id`) REFERENCES `appointment_email_attempts`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`authorized_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "appointment_email_retry_authorizations_reason_valid" CHECK(length(trim("appointment_email_retry_authorizations"."reason")) BETWEEN 1 AND 500),
	CONSTRAINT "appointment_email_retry_authorizations_evidence_valid" CHECK(length(trim("appointment_email_retry_authorizations"."provider_evidence_reference")) BETWEEN 1 AND 200)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `appointment_email_retry_authorizations_attempt_unique` ON `appointment_email_retry_authorizations` (`attempt_id`);--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_appointment_email_attempts` (
	`id` text PRIMARY KEY NOT NULL,
	`decision_id` text NOT NULL,
	`attempt_number` integer NOT NULL,
	`requested_by` text NOT NULL,
	`requested_at` integer NOT NULL,
	`status` text NOT NULL,
	`provider_message_id` text,
	`resolved_at` integer,
	FOREIGN KEY (`decision_id`) REFERENCES `appointment_decisions`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`requested_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "appointment_email_attempts_number_valid" CHECK("__new_appointment_email_attempts"."attempt_number" >= 1),
	CONSTRAINT "appointment_email_attempts_status_valid" CHECK("__new_appointment_email_attempts"."status" IN ('claimed', 'accepted', 'uncertain')),
	CONSTRAINT "appointment_email_attempts_acceptance_valid" CHECK(
    ("__new_appointment_email_attempts"."status" = 'accepted' AND COALESCE(length(trim("__new_appointment_email_attempts"."provider_message_id")), 0) > 0 AND "__new_appointment_email_attempts"."resolved_at" IS NOT NULL)
    OR ("__new_appointment_email_attempts"."status" = 'claimed' AND "__new_appointment_email_attempts"."provider_message_id" IS NULL AND "__new_appointment_email_attempts"."resolved_at" IS NULL)
    OR ("__new_appointment_email_attempts"."status" = 'uncertain' AND "__new_appointment_email_attempts"."provider_message_id" IS NULL AND "__new_appointment_email_attempts"."resolved_at" IS NOT NULL)
  )
);
--> statement-breakpoint
INSERT INTO `__new_appointment_email_attempts`("id", "decision_id", "attempt_number", "requested_by", "requested_at", "status", "provider_message_id", "resolved_at") SELECT "id", "decision_id", 1, "requested_by", "requested_at", "status", "provider_message_id", "resolved_at" FROM `appointment_email_attempts`;--> statement-breakpoint
DROP TABLE `appointment_email_attempts`;--> statement-breakpoint
ALTER TABLE `__new_appointment_email_attempts` RENAME TO `appointment_email_attempts`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `appointment_email_attempts_decision_number_unique` ON `appointment_email_attempts` (`decision_id`,`attempt_number`);
