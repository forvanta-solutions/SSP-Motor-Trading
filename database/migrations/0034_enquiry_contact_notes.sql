CREATE TABLE `enquiry_contact_notes` (
	`id` text PRIMARY KEY NOT NULL,
	`enquiry_id` text NOT NULL,
	`channel` text NOT NULL,
	`note` text NOT NULL,
	`contacted_at` integer NOT NULL,
	`recorded_at` integer NOT NULL,
	`recorded_by` text NOT NULL,
	FOREIGN KEY (`enquiry_id`) REFERENCES `enquiries`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`recorded_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "enquiry_contact_notes_channel_required" CHECK(length(trim("enquiry_contact_notes"."channel")) > 0),
	CONSTRAINT "enquiry_contact_notes_note_required" CHECK(length(trim("enquiry_contact_notes"."note")) > 0),
	CONSTRAINT "enquiry_contact_notes_dates_valid" CHECK(
    typeof("enquiry_contact_notes"."contacted_at") = 'integer' AND typeof("enquiry_contact_notes"."recorded_at") = 'integer'
  )
);
--> statement-breakpoint
CREATE INDEX `enquiry_contact_notes_history_idx` ON `enquiry_contact_notes` (`enquiry_id`,`contacted_at`,`id`);