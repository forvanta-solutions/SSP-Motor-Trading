CREATE TABLE `sales` (
	`id` text PRIMARY KEY NOT NULL,
	`reference` text NOT NULL,
	`customer_id` text NOT NULL,
	`vehicle_id` text NOT NULL,
	`representative_id` text,
	`approved_vehicle_price_id` text NOT NULL,
	`selling_price_minor` integer NOT NULL,
	`down_payment_minor` integer NOT NULL,
	`final_settlement_source` text NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`created_by` text NOT NULL,
	`created_by_role` text NOT NULL,
	`created_at` integer NOT NULL,
	`expires_at` integer NOT NULL,
	FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`vehicle_id`) REFERENCES `vehicles`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`representative_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`approved_vehicle_price_id`) REFERENCES `vehicle_approved_prices`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "sales_status_valid" CHECK("sales"."status" IN ('draft', 'expired', 'cancelled')),
	CONSTRAINT "sales_creator_role_valid" CHECK("sales"."created_by_role" IN ('ceo', 'manager')),
	CONSTRAINT "sales_source_valid" CHECK("sales"."final_settlement_source" IN ('customer', 'finance_company', 'both')),
	CONSTRAINT "sales_amounts_valid" CHECK(
    typeof("sales"."selling_price_minor") = 'integer' AND "sales"."selling_price_minor" BETWEEN 1 AND 9007199254740991
    AND typeof("sales"."down_payment_minor") = 'integer' AND "sales"."down_payment_minor" BETWEEN 1 AND "sales"."selling_price_minor"
  ),
	CONSTRAINT "sales_expiry_valid" CHECK(typeof("sales"."expires_at") = 'integer' AND "sales"."expires_at" > "sales"."created_at")
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sales_reference_unique` ON `sales` (`reference`);--> statement-breakpoint
CREATE INDEX `sales_status_expiry_idx` ON `sales` (`status`,`expires_at`);