CREATE TABLE `sale_price_revision_requests` (
	`id` text PRIMARY KEY NOT NULL,
	`base_invoice_version_id` text NOT NULL,
	`selling_price_minor` integer NOT NULL,
	`down_payment_minor` integer NOT NULL,
	`final_settlement_source` text NOT NULL,
	`reason` text NOT NULL,
	`requested_by` text NOT NULL,
	`requested_at` integer NOT NULL,
	FOREIGN KEY (`base_invoice_version_id`) REFERENCES `sale_invoice_versions`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`requested_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "sale_price_revision_requests_amounts_valid" CHECK(
    typeof("sale_price_revision_requests"."selling_price_minor") = 'integer' AND "sale_price_revision_requests"."selling_price_minor" BETWEEN 1 AND 9007199254740991
    AND typeof("sale_price_revision_requests"."down_payment_minor") = 'integer' AND "sale_price_revision_requests"."down_payment_minor" BETWEEN 1 AND "sale_price_revision_requests"."selling_price_minor"
  ),
	CONSTRAINT "sale_price_revision_requests_source_valid" CHECK("sale_price_revision_requests"."final_settlement_source" IN ('customer', 'finance_company', 'both')),
	CONSTRAINT "sale_price_revision_requests_reason_valid" CHECK(length(trim("sale_price_revision_requests"."reason")) BETWEEN 1 AND 500)
);
--> statement-breakpoint
CREATE INDEX `sale_price_revision_requests_base_idx` ON `sale_price_revision_requests` (`base_invoice_version_id`);