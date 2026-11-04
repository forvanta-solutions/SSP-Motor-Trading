CREATE TABLE `import_shipments` (
	`import_id` text PRIMARY KEY NOT NULL,
	`method` text NOT NULL,
	`shipped_at` integer NOT NULL,
	`notes` text,
	`recorded_by` text NOT NULL,
	`recorded_at` integer NOT NULL,
	FOREIGN KEY (`import_id`) REFERENCES `vehicle_imports`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`recorded_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "import_shipments_method_valid" CHECK("import_shipments"."method" IN ('roro', 'container')),
	CONSTRAINT "import_shipments_dates_valid" CHECK(typeof("import_shipments"."shipped_at") = 'integer' AND "import_shipments"."shipped_at" <= "import_shipments"."recorded_at")
);
