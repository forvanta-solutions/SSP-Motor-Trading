CREATE TABLE `customer_import_terms` (
	`import_id` text PRIMARY KEY NOT NULL,
	`customer_id` text NOT NULL,
	`price_basis` text NOT NULL,
	`selling_price_minor` integer NOT NULL,
	`advance_minor` integer NOT NULL,
	`down_payment_minor` integer NOT NULL,
	`down_payment_timing` text NOT NULL,
	`final_settlement_source` text NOT NULL,
	FOREIGN KEY (`import_id`) REFERENCES `vehicle_imports`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "customer_import_terms_price_basis_valid" CHECK("customer_import_terms"."price_basis" IN ('fixed', 'estimated')),
	CONSTRAINT "customer_import_terms_amounts_valid" CHECK(
    typeof("customer_import_terms"."selling_price_minor") = 'integer' AND "customer_import_terms"."selling_price_minor" BETWEEN 1 AND 9007199254740991
    AND typeof("customer_import_terms"."advance_minor") = 'integer' AND "customer_import_terms"."advance_minor" > 0
    AND typeof("customer_import_terms"."down_payment_minor") = 'integer' AND "customer_import_terms"."down_payment_minor" > 0
    AND "customer_import_terms"."down_payment_minor" <= "customer_import_terms"."selling_price_minor" - "customer_import_terms"."advance_minor"
  ),
	CONSTRAINT "customer_import_terms_timing_present" CHECK(length(trim("customer_import_terms"."down_payment_timing")) > 0),
	CONSTRAINT "customer_import_terms_source_valid" CHECK("customer_import_terms"."final_settlement_source" IN ('customer', 'finance_company', 'both'))
);
--> statement-breakpoint
CREATE INDEX `customer_import_terms_customer_idx` ON `customer_import_terms` (`customer_id`);--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_vehicle_imports` (
	`id` text PRIMARY KEY NOT NULL,
	`reference` text NOT NULL,
	`type` text NOT NULL,
	`status` text NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`vehicle_id` text,
	`purchased_at` integer,
	`bill_of_lading_approved_at` integer,
	`released_at` integer,
	`vehicle_requirements` text NOT NULL,
	`created_by` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`vehicle_id`) REFERENCES `vehicles`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "vehicle_imports_type_valid" CHECK("__new_vehicle_imports"."type" IN ('company_stock', 'customer_specific')),
	CONSTRAINT "vehicle_imports_status_valid" CHECK("__new_vehicle_imports"."status" IN ('draft', 'confirmed', 'purchased')),
	CONSTRAINT "vehicle_imports_purchase_valid" CHECK(
    ("__new_vehicle_imports"."status" = 'purchased' AND "__new_vehicle_imports"."vehicle_id" IS NOT NULL AND typeof("__new_vehicle_imports"."purchased_at") = 'integer')
    OR ("__new_vehicle_imports"."status" <> 'purchased' AND "__new_vehicle_imports"."vehicle_id" IS NULL AND "__new_vehicle_imports"."purchased_at" IS NULL)
  ),
	CONSTRAINT "vehicle_imports_version_valid" CHECK(typeof("__new_vehicle_imports"."version") = 'integer' AND "__new_vehicle_imports"."version" >= 1),
	CONSTRAINT "vehicle_imports_requirements_present" CHECK(length(trim("__new_vehicle_imports"."vehicle_requirements")) > 0)
);
--> statement-breakpoint
INSERT INTO `__new_vehicle_imports`("id", "reference", "type", "status", "version", "vehicle_id", "purchased_at", "bill_of_lading_approved_at", "released_at", "vehicle_requirements", "created_by", "created_at") SELECT "id", "reference", "type", "status", "version", "vehicle_id", "purchased_at", "bill_of_lading_approved_at", "released_at", "vehicle_requirements", "created_by", "created_at" FROM `vehicle_imports`;--> statement-breakpoint
DROP TABLE `vehicle_imports`;--> statement-breakpoint
ALTER TABLE `__new_vehicle_imports` RENAME TO `vehicle_imports`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `vehicle_imports_reference_unique` ON `vehicle_imports` (`reference`);--> statement-breakpoint
CREATE UNIQUE INDEX `vehicle_imports_vehicle_unique` ON `vehicle_imports` (`vehicle_id`);