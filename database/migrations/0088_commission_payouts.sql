CREATE TABLE `commission_payout_decisions` (
	`id` text PRIMARY KEY NOT NULL,
	`payout_id` text NOT NULL,
	`decision` text NOT NULL,
	`reason` text NOT NULL,
	`decided_by` text NOT NULL,
	`decided_at` integer NOT NULL,
	FOREIGN KEY (`payout_id`) REFERENCES `commission_payouts`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`decided_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "commission_payout_decisions_valid" CHECK("commission_payout_decisions"."decision" IN ('verify', 'reject')),
	CONSTRAINT "commission_payout_decisions_reason_valid" CHECK(length(trim("commission_payout_decisions"."reason")) BETWEEN 1 AND 500)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `commission_payout_decisions_payout_unique` ON `commission_payout_decisions` (`payout_id`);--> statement-breakpoint
CREATE TABLE `commission_payouts` (
	`id` text PRIMARY KEY NOT NULL,
	`reference` text NOT NULL,
	`sale_id` text NOT NULL,
	`amount_minor` integer NOT NULL,
	`method` text NOT NULL,
	`paid_at` integer NOT NULL,
	`transaction_reference` text,
	`evidence_object_key` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`recorded_by` text NOT NULL,
	`recorded_at` integer NOT NULL,
	FOREIGN KEY (`sale_id`) REFERENCES `commission_payout_approvals`(`sale_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`recorded_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "commission_payouts_status_valid" CHECK("commission_payouts"."status" IN ('pending', 'verified', 'rejected')),
	CONSTRAINT "commission_payouts_method_valid" CHECK("commission_payouts"."method" IN ('cash', 'bank_transfer', 'cheque')),
	CONSTRAINT "commission_payouts_amount_positive" CHECK("commission_payouts"."amount_minor" > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `commission_payouts_reference_unique` ON `commission_payouts` (`reference`);--> statement-breakpoint
CREATE UNIQUE INDEX `commission_payouts_active_sale_unique` ON `commission_payouts` (`sale_id`) WHERE "commission_payouts"."status" IN ('pending', 'verified');--> statement-breakpoint
CREATE INDEX `commission_payouts_sale_time_idx` ON `commission_payouts` (`sale_id`,`recorded_at`);