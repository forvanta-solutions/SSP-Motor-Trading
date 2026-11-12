CREATE TABLE `quotation_document_snapshots` (
	`id` text PRIMARY KEY NOT NULL,
	`revision_id` text NOT NULL,
	`payload` text NOT NULL,
	`captured_by` text NOT NULL,
	`captured_at` integer NOT NULL,
	FOREIGN KEY (`revision_id`) REFERENCES `quotation_revisions`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`captured_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "quotation_document_snapshots_payload_valid" CHECK(json_valid("quotation_document_snapshots"."payload") = 1)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `quotation_document_snapshots_revision_unique` ON `quotation_document_snapshots` (`revision_id`);