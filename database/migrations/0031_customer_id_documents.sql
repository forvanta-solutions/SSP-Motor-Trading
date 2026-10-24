CREATE TABLE `customer_id_documents` (
	`id` text PRIMARY KEY NOT NULL,
	`customer_id` text NOT NULL,
	`version` integer NOT NULL,
	`object_key` text NOT NULL,
	`size_bytes` integer NOT NULL,
	`submitted_by` text NOT NULL,
	`submitted_at` integer NOT NULL,
	FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`submitted_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "customer_id_documents_version_valid" CHECK(
    typeof("customer_id_documents"."version") = 'integer' AND "customer_id_documents"."version" BETWEEN 1 AND 9007199254740991
  ),
	CONSTRAINT "customer_id_documents_size_valid" CHECK(
    typeof("customer_id_documents"."size_bytes") = 'integer' AND "customer_id_documents"."size_bytes" BETWEEN 1 AND 5000000
  ),
	CONSTRAINT "customer_id_documents_object_key_required" CHECK(length(trim("customer_id_documents"."object_key")) > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `customer_id_documents_customer_version_unique` ON `customer_id_documents` (`customer_id`,`version`);--> statement-breakpoint
CREATE UNIQUE INDEX `customer_id_documents_object_key_unique` ON `customer_id_documents` (`object_key`);