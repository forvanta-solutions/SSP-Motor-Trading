CREATE TABLE `sale_handover_reviews` (
	`id` text PRIMARY KEY NOT NULL,
	`handover_id` text NOT NULL,
	`handover_version` integer NOT NULL,
	`decision` text NOT NULL,
	`reason` text NOT NULL,
	`reviewed_by` text NOT NULL,
	`reviewed_at` integer NOT NULL,
	FOREIGN KEY (`handover_id`) REFERENCES `sale_handovers`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`reviewed_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "sale_handover_reviews_decision_valid" CHECK("sale_handover_reviews"."decision" IN ('approve', 'reject')),
	CONSTRAINT "sale_handover_reviews_reason_valid" CHECK(length("sale_handover_reviews"."reason") <= 500)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sale_handover_reviews_version_unique` ON `sale_handover_reviews` (`handover_id`,`handover_version`);