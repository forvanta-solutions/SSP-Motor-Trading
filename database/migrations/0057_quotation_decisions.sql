CREATE TABLE `quotation_decisions` (
	`id` text PRIMARY KEY NOT NULL,
	`revision_id` text NOT NULL,
	`decision` text NOT NULL,
	`reason` text NOT NULL,
	`decided_by` text NOT NULL,
	`decided_at` integer NOT NULL,
	FOREIGN KEY (`revision_id`) REFERENCES `quotation_revisions`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`decided_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "quotation_decisions_value_valid" CHECK("quotation_decisions"."decision" IN ('approve', 'reject')),
	CONSTRAINT "quotation_decisions_reason_required" CHECK(length(trim("quotation_decisions"."reason")) > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `quotation_decisions_revision_unique` ON `quotation_decisions` (`revision_id`);