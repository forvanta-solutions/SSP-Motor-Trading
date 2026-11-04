PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_vehicle_imports` (
	`id` text PRIMARY KEY NOT NULL,
	`reference` text NOT NULL,
	`type` text NOT NULL,
	`status` text NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`vehicle_id` text,
	`purchased_at` integer,
	`vehicle_requirements` text NOT NULL,
	`created_by` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`vehicle_id`) REFERENCES `vehicles`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "vehicle_imports_type_valid" CHECK("__new_vehicle_imports"."type" = 'company_stock'),
	CONSTRAINT "vehicle_imports_status_valid" CHECK("__new_vehicle_imports"."status" IN ('draft', 'confirmed', 'purchased')),
	CONSTRAINT "vehicle_imports_purchase_valid" CHECK(
    ("__new_vehicle_imports"."status" = 'purchased' AND "__new_vehicle_imports"."vehicle_id" IS NOT NULL AND typeof("__new_vehicle_imports"."purchased_at") = 'integer')
    OR ("__new_vehicle_imports"."status" <> 'purchased' AND "__new_vehicle_imports"."vehicle_id" IS NULL AND "__new_vehicle_imports"."purchased_at" IS NULL)
  ),
	CONSTRAINT "vehicle_imports_version_valid" CHECK(typeof("__new_vehicle_imports"."version") = 'integer' AND "__new_vehicle_imports"."version" >= 1),
	CONSTRAINT "vehicle_imports_requirements_present" CHECK(length(trim("__new_vehicle_imports"."vehicle_requirements")) > 0)
);
--> statement-breakpoint
INSERT INTO `__new_vehicle_imports`("id", "reference", "type", "status", "version", "vehicle_id", "purchased_at", "vehicle_requirements", "created_by", "created_at") SELECT "id", "reference", "type", "status", "version", "vehicle_id", "purchased_at", "vehicle_requirements", "created_by", "created_at" FROM `vehicle_imports`;--> statement-breakpoint
DROP TABLE `vehicle_imports`;--> statement-breakpoint
ALTER TABLE `__new_vehicle_imports` RENAME TO `vehicle_imports`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `vehicle_imports_reference_unique` ON `vehicle_imports` (`reference`);--> statement-breakpoint
CREATE UNIQUE INDEX `vehicle_imports_vehicle_unique` ON `vehicle_imports` (`vehicle_id`);