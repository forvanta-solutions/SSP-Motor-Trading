CREATE TABLE `sale_agreements` (
	`id` text PRIMARY KEY NOT NULL,
	`sale_id` text NOT NULL,
	`sale_version` integer NOT NULL,
	`upload_version` integer NOT NULL,
	`object_key` text NOT NULL,
	`size_bytes` integer NOT NULL,
	`signed_at` integer NOT NULL,
	`submitted_by` text NOT NULL,
	`submitted_at` integer NOT NULL,
	FOREIGN KEY (`sale_id`) REFERENCES `sales`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`submitted_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "sale_agreements_size_valid" CHECK(typeof("sale_agreements"."size_bytes") = 'integer' AND "sale_agreements"."size_bytes" BETWEEN 1 AND 5000000),
	CONSTRAINT "sale_agreements_date_valid" CHECK(typeof("sale_agreements"."signed_at") = 'integer' AND "sale_agreements"."signed_at" <= "sale_agreements"."submitted_at")
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sale_agreements_sale_upload_unique` ON `sale_agreements` (`sale_id`,`upload_version`);--> statement-breakpoint
CREATE UNIQUE INDEX `sale_agreements_object_key_unique` ON `sale_agreements` (`object_key`);