CREATE TABLE `customer_import_agreements` (
	`id` text PRIMARY KEY NOT NULL,
	`import_id` text NOT NULL,
	`import_version` integer NOT NULL,
	`object_key` text NOT NULL,
	`size_bytes` integer NOT NULL,
	`submitted_by` text NOT NULL,
	`submitted_at` integer NOT NULL,
	FOREIGN KEY (`import_id`) REFERENCES `customer_import_terms`(`import_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`submitted_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "customer_import_agreements_size_valid" CHECK(
    typeof("customer_import_agreements"."size_bytes") = 'integer' AND "customer_import_agreements"."size_bytes" BETWEEN 1 AND 5000000
  )
);
--> statement-breakpoint
CREATE UNIQUE INDEX `customer_import_agreements_version_unique` ON `customer_import_agreements` (`import_id`,`import_version`);--> statement-breakpoint
CREATE UNIQUE INDEX `customer_import_agreements_object_key_unique` ON `customer_import_agreements` (`object_key`);