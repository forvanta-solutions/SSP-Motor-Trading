CREATE TABLE `payment_refund_decisions` (
	`refund_id` text PRIMARY KEY NOT NULL,
	`decision` text NOT NULL,
	`reason` text NOT NULL,
	`decided_by` text NOT NULL,
	`decided_at` integer NOT NULL,
	FOREIGN KEY (`refund_id`) REFERENCES `payment_refunds`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`decided_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "payment_refund_decisions_value_valid" CHECK("payment_refund_decisions"."decision" IN ('cancel', 'verify', 'reject')),
	CONSTRAINT "payment_refund_decisions_reason_valid" CHECK(length(trim("payment_refund_decisions"."reason")) BETWEEN 1 AND 500)
);
--> statement-breakpoint
CREATE TABLE `payment_refund_executions` (
	`refund_id` text PRIMARY KEY NOT NULL,
	`method` text NOT NULL,
	`executed_at` integer NOT NULL,
	`evidence_object_key` text NOT NULL,
	`transaction_reference` text,
	`recorded_by` text NOT NULL,
	`recorded_at` integer NOT NULL,
	FOREIGN KEY (`refund_id`) REFERENCES `payment_refunds`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`recorded_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "payment_refund_executions_method_valid" CHECK("payment_refund_executions"."method" IN ('cash', 'bank_transfer', 'cheque')),
	CONSTRAINT "payment_refund_executions_date_valid" CHECK(typeof("payment_refund_executions"."executed_at") = 'integer' AND "payment_refund_executions"."executed_at" BETWEEN 1 AND "payment_refund_executions"."recorded_at"),
	CONSTRAINT "payment_refund_executions_evidence_valid" CHECK(length(trim("payment_refund_executions"."evidence_object_key")) > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `payment_refund_executions_evidence_unique` ON `payment_refund_executions` (`evidence_object_key`);--> statement-breakpoint
CREATE TABLE `payment_refunds` (
	`id` text PRIMARY KEY NOT NULL,
	`reference` text NOT NULL,
	`sale_payment_id` text,
	`import_payment_id` text,
	`amount_minor` integer NOT NULL,
	`reason` text NOT NULL,
	`authorized_by` text NOT NULL,
	`authorized_at` integer NOT NULL,
	FOREIGN KEY (`sale_payment_id`) REFERENCES `sale_payments`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`import_payment_id`) REFERENCES `import_payments`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`authorized_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "payment_refunds_one_original_payment" CHECK(("payment_refunds"."sale_payment_id" IS NULL) <> ("payment_refunds"."import_payment_id" IS NULL)),
	CONSTRAINT "payment_refunds_amount_valid" CHECK(typeof("payment_refunds"."amount_minor") = 'integer' AND "payment_refunds"."amount_minor" BETWEEN 1 AND 9007199254740991),
	CONSTRAINT "payment_refunds_reason_valid" CHECK(length(trim("payment_refunds"."reason")) BETWEEN 1 AND 500)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `payment_refunds_reference_unique` ON `payment_refunds` (`reference`);--> statement-breakpoint
CREATE INDEX `payment_refunds_sale_payment_idx` ON `payment_refunds` (`sale_payment_id`);--> statement-breakpoint
CREATE INDEX `payment_refunds_import_payment_idx` ON `payment_refunds` (`import_payment_id`);