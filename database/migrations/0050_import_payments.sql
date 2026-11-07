CREATE TABLE `import_payments` (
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
	FOREIGN KEY (`import_id`) REFERENCES `customer_import_terms`(`import_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`recorded_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "import_payments_stage_valid" CHECK("import_payments"."stage" = 'advance'),
	CONSTRAINT "import_payments_payer_valid" CHECK("import_payments"."payer" = 'customer'),
	CONSTRAINT "import_payments_method_valid" CHECK("import_payments"."method" = 'cash'),
	CONSTRAINT "import_payments_status_valid" CHECK("import_payments"."status" IN ('pending', 'verified', 'rejected')),
	CONSTRAINT "import_payments_amount_valid" CHECK(
    typeof("import_payments"."amount_minor") = 'integer' AND "import_payments"."amount_minor" BETWEEN 1 AND 9007199254740991
  )
);
--> statement-breakpoint
CREATE UNIQUE INDEX `import_payments_reference_unique` ON `import_payments` (`reference`);--> statement-breakpoint
CREATE INDEX `import_payments_stage_status_idx` ON `import_payments` (`import_id`,`stage`,`status`);