CREATE TABLE `commission_recovery_repayment_decisions` (
	`id` text PRIMARY KEY NOT NULL,
	`repayment_id` text NOT NULL,
	`decision` text NOT NULL,
	`reason` text NOT NULL,
	`decided_by` text NOT NULL,
	`decided_at` integer NOT NULL,
	FOREIGN KEY (`repayment_id`) REFERENCES `commission_recovery_repayments`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`decided_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "commission_recovery_repayment_decisions_valid" CHECK("commission_recovery_repayment_decisions"."decision" IN ('verify', 'reject')),
	CONSTRAINT "commission_recovery_repayment_decisions_reason_valid" CHECK(length(trim("commission_recovery_repayment_decisions"."reason")) BETWEEN 1 AND 500)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `commission_recovery_repayment_decisions_unique` ON `commission_recovery_repayment_decisions` (`repayment_id`);--> statement-breakpoint
CREATE TABLE `commission_recovery_repayments` (
	`id` text PRIMARY KEY NOT NULL,
	`recovery_id` text NOT NULL,
	`amount_minor` integer NOT NULL,
	`method` text NOT NULL,
	`received_at` integer NOT NULL,
	`cheque_cleared_at` integer,
	`transaction_reference` text,
	`evidence_object_key` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`recorded_by` text NOT NULL,
	`recorded_at` integer NOT NULL,
	FOREIGN KEY (`recovery_id`) REFERENCES `commission_recoveries`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`recorded_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "commission_recovery_repayments_amount_positive" CHECK("commission_recovery_repayments"."amount_minor" > 0),
	CONSTRAINT "commission_recovery_repayments_method_valid" CHECK("commission_recovery_repayments"."method" IN ('cash', 'bank_transfer', 'cheque')),
	CONSTRAINT "commission_recovery_repayments_status_valid" CHECK("commission_recovery_repayments"."status" IN ('pending', 'verified', 'rejected'))
);
--> statement-breakpoint
CREATE INDEX `commission_recovery_repayments_recovery_time_idx` ON `commission_recovery_repayments` (`recovery_id`,`recorded_at`);