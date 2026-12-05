CREATE TABLE `appointment_decisions` (
	`id` text PRIMARY KEY NOT NULL,
	`enquiry_id` text NOT NULL,
	`version` integer NOT NULL,
	`decision` text NOT NULL,
	`scheduled_at` integer,
	`reason` text,
	`decided_by` text NOT NULL,
	`decided_at` integer NOT NULL,
	FOREIGN KEY (`enquiry_id`) REFERENCES `appointment_requests`(`enquiry_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`decided_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "appointment_decisions_version_valid" CHECK(typeof("appointment_decisions"."version") = 'integer' AND "appointment_decisions"."version" >= 1),
	CONSTRAINT "appointment_decisions_choice_valid" CHECK("appointment_decisions"."decision" IN ('confirm', 'reject', 'reschedule')),
	CONSTRAINT "appointment_decisions_schedule_valid" CHECK(
    ("appointment_decisions"."decision" = 'reject' AND "appointment_decisions"."scheduled_at" IS NULL)
    OR ("appointment_decisions"."decision" IN ('confirm', 'reschedule') AND typeof("appointment_decisions"."scheduled_at") = 'integer')
  ),
	CONSTRAINT "appointment_decisions_reason_valid" CHECK(
    "appointment_decisions"."decision" = 'confirm' OR COALESCE(length(trim("appointment_decisions"."reason")), 0) > 0
  )
);
--> statement-breakpoint
CREATE UNIQUE INDEX `appointment_decisions_enquiry_version_unique` ON `appointment_decisions` (`enquiry_id`,`version`);