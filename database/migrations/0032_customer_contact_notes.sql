CREATE TABLE `customer_contact_notes` (
	`id` text PRIMARY KEY NOT NULL,
	`customer_id` text NOT NULL,
	`channel` text NOT NULL,
	`note` text NOT NULL,
	`contacted_at` integer NOT NULL,
	`recorded_at` integer NOT NULL,
	`recorded_by` text NOT NULL,
	FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`recorded_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "customer_contact_notes_channel_required" CHECK(length(trim("customer_contact_notes"."channel")) > 0),
	CONSTRAINT "customer_contact_notes_note_required" CHECK(length(trim("customer_contact_notes"."note")) > 0),
	CONSTRAINT "customer_contact_notes_dates_valid" CHECK(
    typeof("customer_contact_notes"."contacted_at") = 'integer' AND typeof("customer_contact_notes"."recorded_at") = 'integer'
  )
);
--> statement-breakpoint
CREATE INDEX `customer_contact_notes_history_idx` ON `customer_contact_notes` (`customer_id`,`contacted_at`,`id`);