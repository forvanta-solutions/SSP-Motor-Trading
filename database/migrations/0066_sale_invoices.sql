CREATE TABLE `sale_invoice_versions` (
	`id` text PRIMARY KEY NOT NULL,
	`invoice_id` text NOT NULL,
	`version` integer NOT NULL,
	`issued_at` integer NOT NULL,
	`issued_by` text NOT NULL,
	`sale_reference` text NOT NULL,
	`customer_name` text NOT NULL,
	`customer_address` text NOT NULL,
	`vehicle_make` text NOT NULL,
	`vehicle_model` text NOT NULL,
	`vehicle_chassis` text NOT NULL,
	`vehicle_registration` text,
	`selling_price_minor` integer NOT NULL,
	`revision_reason` text,
	FOREIGN KEY (`invoice_id`) REFERENCES `sale_invoices`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`issued_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "sale_invoice_versions_price_valid" CHECK(
    typeof("sale_invoice_versions"."selling_price_minor") = 'integer' AND "sale_invoice_versions"."selling_price_minor" BETWEEN 1 AND 9007199254740991
  ),
	CONSTRAINT "sale_invoice_versions_revision_valid" CHECK(
    typeof("sale_invoice_versions"."version") = 'integer' AND (
      ("sale_invoice_versions"."version" = 1 AND "sale_invoice_versions"."revision_reason" IS NULL)
      OR ("sale_invoice_versions"."version" > 1 AND COALESCE(length(trim("sale_invoice_versions"."revision_reason")), 0) > 0)
    )
  )
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sale_invoice_versions_invoice_version_unique` ON `sale_invoice_versions` (`invoice_id`,`version`);--> statement-breakpoint
CREATE TABLE `sale_invoices` (
	`id` text PRIMARY KEY NOT NULL,
	`sale_id` text NOT NULL,
	`reference` text NOT NULL,
	FOREIGN KEY (`sale_id`) REFERENCES `sales`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sale_invoices_sale_unique` ON `sale_invoices` (`sale_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `sale_invoices_reference_unique` ON `sale_invoices` (`reference`);