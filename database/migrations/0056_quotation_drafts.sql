CREATE TABLE `quotation_revisions` (
	`id` text PRIMARY KEY NOT NULL,
	`quotation_id` text NOT NULL,
	`revision` integer NOT NULL,
	`vehicle_id` text,
	`vehicle_requirements` text,
	`price_basis` text NOT NULL,
	`quoted_price_minor` integer NOT NULL,
	`advance_minor` integer NOT NULL,
	`down_payment_minor` integer NOT NULL,
	`down_payment_timing` text NOT NULL,
	`final_settlement_source` text NOT NULL,
	`expires_at` integer NOT NULL,
	`warranty` text,
	`delivery_estimate` text,
	`terms` text,
	`created_by` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`quotation_id`) REFERENCES `quotations`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`vehicle_id`) REFERENCES `vehicles`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "quotation_revisions_number_valid" CHECK(typeof("quotation_revisions"."revision") = 'integer' AND "quotation_revisions"."revision" >= 1),
	CONSTRAINT "quotation_revisions_variant_valid" CHECK(
    ("quotation_revisions"."vehicle_id" IS NOT NULL AND "quotation_revisions"."vehicle_requirements" IS NULL AND "quotation_revisions"."price_basis" = 'fixed' AND "quotation_revisions"."advance_minor" = 0)
    OR ("quotation_revisions"."vehicle_id" IS NULL AND "quotation_revisions"."vehicle_requirements" IS NOT NULL
      AND length(trim("quotation_revisions"."vehicle_requirements")) > 0 AND "quotation_revisions"."price_basis" IN ('fixed', 'estimated') AND "quotation_revisions"."advance_minor" > 0)
  ),
	CONSTRAINT "quotation_revisions_amounts_valid" CHECK(
    typeof("quotation_revisions"."quoted_price_minor") = 'integer' AND "quotation_revisions"."quoted_price_minor" BETWEEN 1 AND 9007199254740991
    AND typeof("quotation_revisions"."advance_minor") = 'integer' AND "quotation_revisions"."advance_minor" >= 0
    AND typeof("quotation_revisions"."down_payment_minor") = 'integer' AND "quotation_revisions"."down_payment_minor" > 0
    AND "quotation_revisions"."down_payment_minor" <= "quotation_revisions"."quoted_price_minor" - "quotation_revisions"."advance_minor"
  ),
	CONSTRAINT "quotation_revisions_expiry_valid" CHECK(typeof("quotation_revisions"."expires_at") = 'integer' AND "quotation_revisions"."expires_at" > "quotation_revisions"."created_at"),
	CONSTRAINT "quotation_revisions_timing_present" CHECK(length(trim("quotation_revisions"."down_payment_timing")) > 0),
	CONSTRAINT "quotation_revisions_source_valid" CHECK("quotation_revisions"."final_settlement_source" IN ('customer', 'finance_company', 'both'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `quotation_revisions_number_unique` ON `quotation_revisions` (`quotation_id`,`revision`);--> statement-breakpoint
CREATE TABLE `quotations` (
	`id` text PRIMARY KEY NOT NULL,
	`reference` text NOT NULL,
	`customer_id` text NOT NULL,
	`type` text NOT NULL,
	`created_by` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "quotations_type_valid" CHECK("quotations"."type" IN ('local', 'import'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `quotations_reference_unique` ON `quotations` (`reference`);--> statement-breakpoint
CREATE INDEX `quotations_customer_idx` ON `quotations` (`customer_id`);