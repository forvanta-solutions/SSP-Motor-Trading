CREATE TABLE `sale_draft_decisions` (
	`id` text PRIMARY KEY NOT NULL,
	`sale_id` text NOT NULL,
	`sale_version` integer NOT NULL,
	`kind` text NOT NULL,
	`decision` text NOT NULL,
	`reason` text NOT NULL,
	`decided_by` text NOT NULL,
	`decided_at` integer NOT NULL,
	FOREIGN KEY (`sale_id`) REFERENCES `sales`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`decided_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "sale_draft_decisions_version_valid" CHECK(typeof("sale_draft_decisions"."sale_version") = 'integer' AND "sale_draft_decisions"."sale_version" >= 1),
	CONSTRAINT "sale_draft_decisions_kind_valid" CHECK("sale_draft_decisions"."kind" IN ('manager_draft', 'negotiated_price')),
	CONSTRAINT "sale_draft_decisions_value_valid" CHECK("sale_draft_decisions"."decision" IN ('approve', 'reject')),
	CONSTRAINT "sale_draft_decisions_reason_required" CHECK(length(trim("sale_draft_decisions"."reason")) > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sale_draft_decisions_version_kind_unique` ON `sale_draft_decisions` (`sale_id`,`sale_version`,`kind`);--> statement-breakpoint
ALTER TABLE `sales` ADD `version` integer DEFAULT 1 NOT NULL;