CREATE TABLE `enquiry_status_events` (
	`id` text PRIMARY KEY NOT NULL,
	`enquiry_id` text NOT NULL,
	`version` integer NOT NULL,
	`status` text NOT NULL,
	`recorded_by` text NOT NULL,
	`recorded_at` integer NOT NULL,
	FOREIGN KEY (`enquiry_id`) REFERENCES `enquiries`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`recorded_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "enquiry_status_events_status_required" CHECK(length(trim("enquiry_status_events"."status")) > 0),
	CONSTRAINT "enquiry_status_events_version_valid" CHECK(
    typeof("enquiry_status_events"."version") = 'integer' AND "enquiry_status_events"."version" BETWEEN 1 AND 9007199254740991
  )
);
--> statement-breakpoint
CREATE UNIQUE INDEX `enquiry_status_events_enquiry_version_unique` ON `enquiry_status_events` (`enquiry_id`,`version`);