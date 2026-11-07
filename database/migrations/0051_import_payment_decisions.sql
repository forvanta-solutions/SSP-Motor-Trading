CREATE TABLE `import_payment_decisions` (
	`id` text PRIMARY KEY NOT NULL,
	`payment_id` text NOT NULL,
	`decision` text NOT NULL,
	`reason` text NOT NULL,
	`receipt_reference` text,
	`decided_by` text NOT NULL,
	`decided_at` integer NOT NULL,
	FOREIGN KEY (`payment_id`) REFERENCES `import_payments`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`decided_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "import_payment_decisions_reason_present" CHECK(length(trim("import_payment_decisions"."reason")) > 0),
	CONSTRAINT "import_payment_decisions_receipt_valid" CHECK(
    ("import_payment_decisions"."decision" = 'verify' AND "import_payment_decisions"."receipt_reference" IS NOT NULL)
    OR ("import_payment_decisions"."decision" = 'reject' AND "import_payment_decisions"."receipt_reference" IS NULL)
  )
);
--> statement-breakpoint
CREATE UNIQUE INDEX `import_payment_decisions_payment_unique` ON `import_payment_decisions` (`payment_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `import_payment_decisions_receipt_unique` ON `import_payment_decisions` (`receipt_reference`);