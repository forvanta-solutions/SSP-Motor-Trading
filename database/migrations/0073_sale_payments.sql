CREATE TABLE `sale_payment_decisions` (
	`id` text PRIMARY KEY NOT NULL,
	`payment_id` text NOT NULL,
	`decision` text NOT NULL,
	`reason` text NOT NULL,
	`receipt_reference` text,
	`cheque_cleared_at` integer,
	`decided_by` text NOT NULL,
	`decided_at` integer NOT NULL,
	FOREIGN KEY (`payment_id`) REFERENCES `sale_payments`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`decided_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "sale_payment_decisions_reason_valid" CHECK(length(trim("sale_payment_decisions"."reason")) BETWEEN 1 AND 500),
	CONSTRAINT "sale_payment_decisions_receipt_valid" CHECK(
    ("sale_payment_decisions"."decision" = 'verify' AND "sale_payment_decisions"."receipt_reference" IS NOT NULL)
    OR ("sale_payment_decisions"."decision" = 'reject' AND "sale_payment_decisions"."receipt_reference" IS NULL AND "sale_payment_decisions"."cheque_cleared_at" IS NULL)
  ),
	CONSTRAINT "sale_payment_decisions_cheque_date_valid" CHECK(
    "sale_payment_decisions"."cheque_cleared_at" IS NULL OR (
      typeof("sale_payment_decisions"."cheque_cleared_at") = 'integer' AND "sale_payment_decisions"."cheque_cleared_at" BETWEEN 1 AND "sale_payment_decisions"."decided_at"
    )
  )
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sale_payment_decisions_payment_unique` ON `sale_payment_decisions` (`payment_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `sale_payment_decisions_receipt_unique` ON `sale_payment_decisions` (`receipt_reference`);--> statement-breakpoint
CREATE TABLE `sale_payments` (
	`id` text PRIMARY KEY NOT NULL,
	`reference` text NOT NULL,
	`sale_id` text NOT NULL,
	`stage` text NOT NULL,
	`payer` text NOT NULL,
	`payer_name` text,
	`method` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`amount_minor` integer NOT NULL,
	`paid_at` integer NOT NULL,
	`backdate_reason` text,
	`transaction_reference` text,
	`evidence_object_key` text,
	`notes` text,
	`recorded_by` text NOT NULL,
	`recorded_at` integer NOT NULL,
	FOREIGN KEY (`sale_id`) REFERENCES `sale_confirmations`(`sale_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`recorded_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "sale_payments_stage_payer_valid" CHECK(
    ("sale_payments"."stage" = 'down_payment' AND "sale_payments"."payer" = 'customer')
    OR ("sale_payments"."stage" = 'final_balance' AND (
      "sale_payments"."payer" = 'customer'
      OR ("sale_payments"."payer" = 'finance_company' AND COALESCE(length(trim("sale_payments"."payer_name")), 0) > 0)
    ))
  ),
	CONSTRAINT "sale_payments_method_evidence_valid" CHECK(
    "sale_payments"."method" = 'cash' OR (
      "sale_payments"."method" IN ('bank_transfer', 'cheque') AND COALESCE(length(trim("sale_payments"."evidence_object_key")), 0) > 0
    )
  ),
	CONSTRAINT "sale_payments_status_valid" CHECK("sale_payments"."status" IN ('pending', 'verified', 'rejected')),
	CONSTRAINT "sale_payments_amount_valid" CHECK(
    typeof("sale_payments"."amount_minor") = 'integer' AND "sale_payments"."amount_minor" BETWEEN 1 AND 9007199254740991
  )
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sale_payments_reference_unique` ON `sale_payments` (`reference`);--> statement-breakpoint
CREATE INDEX `sale_payments_sale_stage_status_idx` ON `sale_payments` (`sale_id`,`stage`,`status`);