CREATE TABLE `customer_import_final_prices` (
	`id` text PRIMARY KEY NOT NULL,
	`import_id` text NOT NULL,
	`amount_minor` integer NOT NULL,
	`approved_by` text NOT NULL,
	`approved_at` integer NOT NULL,
	`reason` text NOT NULL,
	FOREIGN KEY (`import_id`) REFERENCES `customer_import_terms`(`import_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`approved_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "customer_import_final_prices_amount_valid" CHECK(
    typeof("customer_import_final_prices"."amount_minor") = 'integer' AND "customer_import_final_prices"."amount_minor" BETWEEN 1 AND 9007199254740991
  ),
	CONSTRAINT "customer_import_final_prices_reason_present" CHECK(length(trim("customer_import_final_prices"."reason")) > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `customer_import_final_prices_import_unique` ON `customer_import_final_prices` (`import_id`);