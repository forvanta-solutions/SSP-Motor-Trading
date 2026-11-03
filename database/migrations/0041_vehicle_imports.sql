CREATE TABLE `vehicle_imports` (
	`id` text PRIMARY KEY NOT NULL,
	`reference` text NOT NULL,
	`type` text NOT NULL,
	`status` text NOT NULL,
	`vehicle_requirements` text NOT NULL,
	`created_by` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "vehicle_imports_type_valid" CHECK("vehicle_imports"."type" = 'company_stock'),
	CONSTRAINT "vehicle_imports_status_valid" CHECK("vehicle_imports"."status" = 'draft'),
	CONSTRAINT "vehicle_imports_requirements_present" CHECK(length(trim("vehicle_imports"."vehicle_requirements")) > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `vehicle_imports_reference_unique` ON `vehicle_imports` (`reference`);