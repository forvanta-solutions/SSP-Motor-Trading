PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_sale_agreements` (
	`id` text PRIMARY KEY NOT NULL,
	`sale_id` text NOT NULL,
	`sale_version` integer NOT NULL,
	`upload_version` integer NOT NULL,
	`object_key` text NOT NULL,
	`size_bytes` integer NOT NULL,
	`signed_at` integer NOT NULL,
	`final_balance_due_date` text,
	`submitted_by` text NOT NULL,
	`submitted_at` integer NOT NULL,
	FOREIGN KEY (`sale_id`) REFERENCES `sales`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`submitted_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "sale_agreements_size_valid" CHECK(typeof("__new_sale_agreements"."size_bytes") = 'integer' AND "__new_sale_agreements"."size_bytes" BETWEEN 1 AND 5000000),
	CONSTRAINT "sale_agreements_date_valid" CHECK(typeof("__new_sale_agreements"."signed_at") = 'integer' AND "__new_sale_agreements"."signed_at" <= "__new_sale_agreements"."submitted_at"),
	CONSTRAINT "sale_agreements_due_date_valid" CHECK("__new_sale_agreements"."final_balance_due_date" IS NULL OR ("__new_sale_agreements"."final_balance_due_date" GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'))
);
--> statement-breakpoint
INSERT INTO `__new_sale_agreements`("id", "sale_id", "sale_version", "upload_version", "object_key", "size_bytes", "signed_at", "final_balance_due_date", "submitted_by", "submitted_at") SELECT "id", "sale_id", "sale_version", "upload_version", "object_key", "size_bytes", "signed_at", NULL, "submitted_by", "submitted_at" FROM `sale_agreements`;--> statement-breakpoint
DROP TABLE `sale_agreements`;--> statement-breakpoint
ALTER TABLE `__new_sale_agreements` RENAME TO `sale_agreements`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `sale_agreements_sale_upload_unique` ON `sale_agreements` (`sale_id`,`upload_version`);--> statement-breakpoint
CREATE UNIQUE INDEX `sale_agreements_object_key_unique` ON `sale_agreements` (`object_key`);
