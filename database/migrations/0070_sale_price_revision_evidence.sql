CREATE TABLE `sale_price_revision_evidence` (
	`id` text PRIMARY KEY NOT NULL,
	`request_id` text NOT NULL,
	`object_key` text NOT NULL,
	`size_bytes` integer NOT NULL,
	`submitted_by` text NOT NULL,
	`submitted_at` integer NOT NULL,
	FOREIGN KEY (`request_id`) REFERENCES `sale_price_revision_requests`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`submitted_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "sale_price_revision_evidence_size_valid" CHECK(typeof("sale_price_revision_evidence"."size_bytes") = 'integer' AND "sale_price_revision_evidence"."size_bytes" BETWEEN 1 AND 5000000)
);
--> statement-breakpoint
CREATE INDEX `sale_price_revision_evidence_request_idx` ON `sale_price_revision_evidence` (`request_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `sale_price_revision_evidence_object_unique` ON `sale_price_revision_evidence` (`object_key`);