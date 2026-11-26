-- Preserve dependent rows before replacing the parent table in the migration transaction.
CREATE TABLE `__new_import_payments` (
	`id` text PRIMARY KEY NOT NULL,
	`reference` text NOT NULL,
	`import_id` text NOT NULL,
	`stage` text NOT NULL,
	`payer` text NOT NULL,
	`method` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`amount_minor` integer NOT NULL,
	`paid_at` integer NOT NULL,
	`backdate_reason` text,
	`transaction_reference` text,
	`notes` text,
	`recorded_by` text NOT NULL,
	`recorded_at` integer NOT NULL,
	`evidence_object_key` text,
	FOREIGN KEY (`import_id`) REFERENCES `customer_import_terms`(`import_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`recorded_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "import_payments_stage_valid" CHECK("__new_import_payments"."stage" IN ('advance', 'down_payment')),
	CONSTRAINT "import_payments_payer_valid" CHECK("__new_import_payments"."payer" = 'customer'),
	CONSTRAINT "import_payments_method_valid" CHECK(
    "__new_import_payments"."method" = 'cash' OR (
      "__new_import_payments"."method" IN ('bank_transfer', 'cheque') AND COALESCE(length(trim("__new_import_payments"."evidence_object_key")), 0) > 0
    )
  ),
	CONSTRAINT "import_payments_status_valid" CHECK("__new_import_payments"."status" IN ('pending', 'verified', 'rejected')),
	CONSTRAINT "import_payments_amount_valid" CHECK(
    typeof("__new_import_payments"."amount_minor") = 'integer' AND "__new_import_payments"."amount_minor" BETWEEN 1 AND 9007199254740991
  )
);
--> statement-breakpoint
INSERT INTO __new_import_payments SELECT import_payments.*, NULL FROM import_payments;
--> statement-breakpoint
CREATE TABLE __backup_import_payment_decisions AS SELECT * FROM import_payment_decisions;
--> statement-breakpoint
CREATE TABLE __backup_sale_import_payment_transfers AS SELECT * FROM sale_import_payment_transfers;
--> statement-breakpoint
CREATE TABLE __backup_payment_corrections AS SELECT * FROM payment_corrections WHERE import_payment_id IS NOT NULL;
--> statement-breakpoint
CREATE TABLE __backup_payment_refunds AS SELECT * FROM payment_refunds WHERE import_payment_id IS NOT NULL;
--> statement-breakpoint
CREATE TABLE __backup_payment_refund_executions AS SELECT * FROM payment_refund_executions WHERE refund_id IN (SELECT id FROM __backup_payment_refunds);
--> statement-breakpoint
CREATE TABLE __backup_payment_refund_decisions AS SELECT * FROM payment_refund_decisions WHERE refund_id IN (SELECT id FROM __backup_payment_refunds);
--> statement-breakpoint
DELETE FROM payment_refund_decisions WHERE refund_id IN (SELECT id FROM __backup_payment_refunds);
--> statement-breakpoint
DELETE FROM payment_refund_executions WHERE refund_id IN (SELECT id FROM __backup_payment_refunds);
--> statement-breakpoint
DELETE FROM payment_refunds WHERE import_payment_id IS NOT NULL;
--> statement-breakpoint
DELETE FROM payment_corrections WHERE import_payment_id IS NOT NULL;
--> statement-breakpoint
DELETE FROM sale_import_payment_transfers;
--> statement-breakpoint
DELETE FROM import_payment_decisions;
--> statement-breakpoint
DROP TABLE import_payments;
--> statement-breakpoint
ALTER TABLE __new_import_payments RENAME TO import_payments;
--> statement-breakpoint
CREATE UNIQUE INDEX `import_payments_reference_unique` ON `import_payments` (`reference`);--> statement-breakpoint
CREATE INDEX `import_payments_stage_status_idx` ON `import_payments` (`import_id`,`stage`,`status`);
--> statement-breakpoint
INSERT INTO import_payment_decisions SELECT * FROM __backup_import_payment_decisions;
--> statement-breakpoint
INSERT INTO sale_import_payment_transfers SELECT * FROM __backup_sale_import_payment_transfers;
--> statement-breakpoint
INSERT INTO payment_corrections SELECT * FROM __backup_payment_corrections;
--> statement-breakpoint
INSERT INTO payment_refunds SELECT * FROM __backup_payment_refunds;
--> statement-breakpoint
INSERT INTO payment_refund_executions SELECT * FROM __backup_payment_refund_executions;
--> statement-breakpoint
INSERT INTO payment_refund_decisions SELECT * FROM __backup_payment_refund_decisions;
--> statement-breakpoint
DROP TABLE __backup_import_payment_decisions;
--> statement-breakpoint
DROP TABLE __backup_sale_import_payment_transfers;
--> statement-breakpoint
DROP TABLE __backup_payment_corrections;
--> statement-breakpoint
DROP TABLE __backup_payment_refunds;
--> statement-breakpoint
DROP TABLE __backup_payment_refund_executions;
--> statement-breakpoint
DROP TABLE __backup_payment_refund_decisions;
--> statement-breakpoint
ALTER TABLE import_payment_decisions ADD COLUMN cheque_cleared_at INTEGER;
