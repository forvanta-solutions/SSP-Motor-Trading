CREATE TABLE `commission_recoveries` (
	`id` text PRIMARY KEY NOT NULL,
	`payout_id` text NOT NULL,
	`amount_minor` integer NOT NULL,
	`reason` text NOT NULL,
	`evidence_object_key` text NOT NULL,
	`authorized_by` text NOT NULL,
	`authorized_at` integer NOT NULL,
	FOREIGN KEY (`payout_id`) REFERENCES `commission_payouts`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`authorized_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "commission_recoveries_amount_positive" CHECK("commission_recoveries"."amount_minor" > 0),
	CONSTRAINT "commission_recoveries_reason_valid" CHECK(length(trim("commission_recoveries"."reason")) BETWEEN 1 AND 500)
);
--> statement-breakpoint
CREATE INDEX `commission_recoveries_payout_time_idx` ON `commission_recoveries` (`payout_id`,`authorized_at`);