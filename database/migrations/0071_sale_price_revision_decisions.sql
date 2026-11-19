CREATE TABLE `sale_price_revision_decisions` (
	`id` text PRIMARY KEY NOT NULL,
	`request_id` text NOT NULL,
	`decision` text NOT NULL,
	`reason` text NOT NULL,
	`decided_by` text NOT NULL,
	`decided_at` integer NOT NULL,
	FOREIGN KEY (`request_id`) REFERENCES `sale_price_revision_requests`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`decided_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "sale_price_revision_decisions_value_valid" CHECK("sale_price_revision_decisions"."decision" IN ('approve', 'reject')),
	CONSTRAINT "sale_price_revision_decisions_reason_valid" CHECK(length(trim("sale_price_revision_decisions"."reason")) BETWEEN 1 AND 500)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sale_price_revision_decisions_request_unique` ON `sale_price_revision_decisions` (`request_id`);