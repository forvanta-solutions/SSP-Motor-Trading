CREATE TABLE `sale_representative_assignments` (
	`id` text PRIMARY KEY NOT NULL,
	`sale_id` text NOT NULL,
	`previous_representative_id` text,
	`representative_id` text NOT NULL,
	`reason` text NOT NULL,
	`assigned_by` text NOT NULL,
	`assigned_at` integer NOT NULL,
	FOREIGN KEY (`sale_id`) REFERENCES `sales`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`previous_representative_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`representative_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`assigned_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "sale_representative_assignments_reason_valid" CHECK(length(trim("sale_representative_assignments"."reason")) BETWEEN 1 AND 500)
);
--> statement-breakpoint
CREATE INDEX `sale_representative_assignments_sale_time_idx` ON `sale_representative_assignments` (`sale_id`,`assigned_at`);
--> statement-breakpoint
CREATE TRIGGER sale_representative_no_completed_update BEFORE UPDATE OF representative_id ON sales
WHEN EXISTS (
  SELECT 1 FROM sale_handovers AS handover
  JOIN sale_handover_completions AS completion ON completion.handover_id = handover.id
  WHERE handover.sale_id = OLD.id
)
BEGIN SELECT RAISE(ABORT, 'Completed handover blocks Representative changes'); END;
