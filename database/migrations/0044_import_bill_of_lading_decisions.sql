CREATE TABLE `import_bill_of_lading_decisions` (
	`id` text PRIMARY KEY NOT NULL,
	`import_id` text NOT NULL,
	`import_version` integer NOT NULL,
	`decision` text NOT NULL,
	`decided_at` integer NOT NULL,
	`recorded_at` integer NOT NULL,
	`decided_by` text NOT NULL,
	`notes` text,
	FOREIGN KEY (`import_id`) REFERENCES `vehicle_imports`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`decided_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "import_bill_of_lading_decisions_value_valid" CHECK("import_bill_of_lading_decisions"."decision" IN ('approve', 'reject'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `import_bill_of_lading_decisions_version_unique` ON `import_bill_of_lading_decisions` (`import_id`,`import_version`);--> statement-breakpoint
ALTER TABLE `vehicle_imports` ADD `bill_of_lading_approved_at` integer;