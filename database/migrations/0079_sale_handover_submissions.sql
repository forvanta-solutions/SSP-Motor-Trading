CREATE TABLE `sale_handover_submissions` (
	`handover_id` text PRIMARY KEY NOT NULL,
	`handover_version` integer NOT NULL,
	`submitted_by` text NOT NULL,
	`submitted_at` integer NOT NULL,
	FOREIGN KEY (`handover_id`) REFERENCES `sale_handovers`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`submitted_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
