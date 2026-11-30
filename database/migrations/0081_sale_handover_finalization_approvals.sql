CREATE TABLE `sale_handover_finalization_approvals` (
	`id` text PRIMARY KEY NOT NULL,
	`handover_id` text NOT NULL,
	`handover_version` integer NOT NULL,
	`manager_id` text NOT NULL,
	`approved_by` text NOT NULL,
	`approved_at` integer NOT NULL,
	FOREIGN KEY (`handover_id`) REFERENCES `sale_handovers`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`manager_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`approved_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sale_handover_finalization_approvals_version_manager_unique` ON `sale_handover_finalization_approvals` (`handover_id`,`handover_version`,`manager_id`);