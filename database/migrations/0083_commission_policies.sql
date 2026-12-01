CREATE TABLE `commission_policies` (
	`id` text PRIMARY KEY NOT NULL,
	`version` integer NOT NULL,
	`effective_date` text NOT NULL,
	`brackets` text NOT NULL,
	`created_by` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "commission_policies_version_positive" CHECK("commission_policies"."version" > 0),
	CONSTRAINT "commission_policies_brackets_json" CHECK(json_valid("commission_policies"."brackets"))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `commission_policies_version_unique` ON `commission_policies` (`version`);--> statement-breakpoint
CREATE UNIQUE INDEX `commission_policies_effective_date_unique` ON `commission_policies` (`effective_date`);