CREATE TABLE `inactive_commission_entitlements` (
	`sale_id` text PRIMARY KEY NOT NULL,
	`representative_id` text NOT NULL,
	`decision` text NOT NULL,
	`reason` text NOT NULL,
	`decided_by` text NOT NULL,
	`decided_at` integer NOT NULL,
	FOREIGN KEY (`sale_id`) REFERENCES `sales`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`representative_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`decided_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "inactive_commission_entitlements_decision_valid" CHECK("inactive_commission_entitlements"."decision" IN ('preserve', 'reject')),
	CONSTRAINT "inactive_commission_entitlements_reason_valid" CHECK(length(trim("inactive_commission_entitlements"."reason")) BETWEEN 1 AND 500)
);
