CREATE TABLE `sale_handovers` (
	`id` text PRIMARY KEY NOT NULL,
	`sale_id` text NOT NULL,
	`branch_id` text NOT NULL,
	`version` integer NOT NULL,
	`collector_name` text NOT NULL,
	`collector_id` text NOT NULL,
	`collector_phone` text NOT NULL,
	`collector_relationship` text NOT NULL,
	`mileage` integer NOT NULL,
	`delivered_at` integer,
	`checklist` text NOT NULL,
	`saved_by` text NOT NULL,
	`saved_at` integer NOT NULL,
	FOREIGN KEY (`sale_id`) REFERENCES `sale_confirmations`(`sale_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`branch_id`) REFERENCES `branches`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`saved_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "sale_handovers_version_valid" CHECK(typeof("sale_handovers"."version") = 'integer' AND "sale_handovers"."version" > 0),
	CONSTRAINT "sale_handovers_mileage_valid" CHECK(typeof("sale_handovers"."mileage") = 'integer' AND "sale_handovers"."mileage" >= 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sale_handovers_sale_unique` ON `sale_handovers` (`sale_id`);