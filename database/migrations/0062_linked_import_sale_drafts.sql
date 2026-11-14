PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_sales` (
	`id` text PRIMARY KEY NOT NULL,
	`reference` text NOT NULL,
	`customer_id` text NOT NULL,
	`vehicle_id` text NOT NULL,
	`reservation_id` text,
	`import_id` text,
	`representative_id` text,
	`approved_vehicle_price_id` text,
	`approved_import_price_id` text,
	`selling_price_minor` integer NOT NULL,
	`down_payment_minor` integer NOT NULL,
	`advance_minor` integer,
	`final_settlement_source` text NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`created_by` text NOT NULL,
	`created_by_role` text NOT NULL,
	`created_at` integer NOT NULL,
	`expires_at` integer,
	FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`vehicle_id`) REFERENCES `vehicles`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`reservation_id`) REFERENCES `reservations`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`import_id`) REFERENCES `vehicle_imports`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`representative_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`approved_vehicle_price_id`) REFERENCES `vehicle_approved_prices`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`approved_import_price_id`) REFERENCES `customer_import_final_prices`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "sales_status_valid" CHECK("__new_sales"."status" IN ('draft', 'expired', 'cancelled')),
	CONSTRAINT "sales_creator_role_valid" CHECK("__new_sales"."created_by_role" IN ('ceo', 'manager')),
	CONSTRAINT "sales_source_valid" CHECK("__new_sales"."final_settlement_source" IN ('customer', 'finance_company', 'both')),
	CONSTRAINT "sales_amounts_valid" CHECK(
    typeof("__new_sales"."selling_price_minor") = 'integer' AND "__new_sales"."selling_price_minor" BETWEEN 1 AND 9007199254740991
    AND typeof("__new_sales"."down_payment_minor") = 'integer'
    AND "__new_sales"."down_payment_minor" BETWEEN 1 AND "__new_sales"."selling_price_minor" - COALESCE("__new_sales"."advance_minor", 0)
  ),
	CONSTRAINT "sales_origin_valid" CHECK(
    ("__new_sales"."import_id" IS NULL AND "__new_sales"."approved_vehicle_price_id" IS NOT NULL AND "__new_sales"."approved_import_price_id" IS NULL
      AND "__new_sales"."advance_minor" IS NULL AND typeof("__new_sales"."expires_at") = 'integer' AND "__new_sales"."expires_at" > "__new_sales"."created_at")
    OR ("__new_sales"."import_id" IS NOT NULL AND "__new_sales"."reservation_id" IS NULL AND "__new_sales"."approved_vehicle_price_id" IS NULL
      AND "__new_sales"."approved_import_price_id" IS NOT NULL AND "__new_sales"."expires_at" IS NULL
      AND typeof("__new_sales"."advance_minor") = 'integer' AND "__new_sales"."advance_minor" > 0)
  )
);
--> statement-breakpoint
INSERT INTO `__new_sales`("id", "reference", "customer_id", "vehicle_id", "reservation_id", "import_id", "representative_id", "approved_vehicle_price_id", "approved_import_price_id", "selling_price_minor", "down_payment_minor", "advance_minor", "final_settlement_source", "status", "created_by", "created_by_role", "created_at", "expires_at") SELECT "id", "reference", "customer_id", "vehicle_id", "reservation_id", "import_id", "representative_id", "approved_vehicle_price_id", "approved_import_price_id", "selling_price_minor", "down_payment_minor", "advance_minor", "final_settlement_source", "status", "created_by", "created_by_role", "created_at", "expires_at" FROM `sales`;--> statement-breakpoint
DROP TABLE `sales`;--> statement-breakpoint
ALTER TABLE `__new_sales` RENAME TO `sales`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `sales_reference_unique` ON `sales` (`reference`);--> statement-breakpoint
CREATE UNIQUE INDEX `sales_reservation_unique` ON `sales` (`reservation_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `sales_active_import_unique` ON `sales` (`import_id`) WHERE "sales"."status" = 'draft';--> statement-breakpoint
CREATE INDEX `sales_status_expiry_idx` ON `sales` (`status`,`expires_at`);