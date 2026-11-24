CREATE TABLE `payment_corrections` (
	`id` text PRIMARY KEY NOT NULL,
	`sale_payment_id` text,
	`import_payment_id` text,
	`kind` text NOT NULL,
	`amount_delta_minor` integer NOT NULL,
	`corrected_description` text,
	`reason` text NOT NULL,
	`evidence_object_key` text NOT NULL,
	`authorized_by` text NOT NULL,
	`authorized_at` integer NOT NULL,
	FOREIGN KEY (`sale_payment_id`) REFERENCES `sale_payments`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`import_payment_id`) REFERENCES `import_payments`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`authorized_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "payment_corrections_one_original_payment" CHECK(("payment_corrections"."sale_payment_id" IS NULL) <> ("payment_corrections"."import_payment_id" IS NULL)),
	CONSTRAINT "payment_corrections_effect_valid" CHECK(
    typeof("payment_corrections"."amount_delta_minor") = 'integer' AND "payment_corrections"."amount_delta_minor" BETWEEN -9007199254740991 AND 9007199254740991
    AND (
      ("payment_corrections"."kind" = 'description' AND "payment_corrections"."amount_delta_minor" = 0
        AND COALESCE(length(trim("payment_corrections"."corrected_description")), 0) > 0)
      OR ("payment_corrections"."kind" = 'amount' AND "payment_corrections"."amount_delta_minor" <> 0)
      OR ("payment_corrections"."kind" = 'reversal' AND "payment_corrections"."amount_delta_minor" < 0)
    )
  ),
	CONSTRAINT "payment_corrections_reason_valid" CHECK(length(trim("payment_corrections"."reason")) BETWEEN 1 AND 500),
	CONSTRAINT "payment_corrections_evidence_valid" CHECK(length(trim("payment_corrections"."evidence_object_key")) > 0)
);
--> statement-breakpoint
CREATE INDEX `payment_corrections_sale_payment_idx` ON `payment_corrections` (`sale_payment_id`);--> statement-breakpoint
CREATE INDEX `payment_corrections_import_payment_idx` ON `payment_corrections` (`import_payment_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `payment_corrections_evidence_unique` ON `payment_corrections` (`evidence_object_key`);