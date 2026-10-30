CREATE TABLE `reservations` (
	`id` text PRIMARY KEY NOT NULL,
	`reference` text NOT NULL,
	`customer_id` text NOT NULL,
	`vehicle_id` text NOT NULL,
	`created_by` text NOT NULL,
	`created_at` integer NOT NULL,
	`expires_at` integer NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`notes` text,
	FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`vehicle_id`) REFERENCES `vehicles`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "reservations_status_valid" CHECK("reservations"."status" IN ('active', 'expired', 'cancelled', 'converted')),
	CONSTRAINT "reservations_expiry_valid" CHECK(
    typeof("reservations"."created_at") = 'integer' AND typeof("reservations"."expires_at") = 'integer'
    AND "reservations"."expires_at" > "reservations"."created_at"
  )
);
--> statement-breakpoint
CREATE UNIQUE INDEX `reservations_reference_unique` ON `reservations` (`reference`);--> statement-breakpoint
CREATE INDEX `reservations_status_expiry_idx` ON `reservations` (`status`,`expires_at`);--> statement-breakpoint
CREATE INDEX `reservations_customer_status_idx` ON `reservations` (`customer_id`,`status`);--> statement-breakpoint
CREATE INDEX `reservations_vehicle_idx` ON `reservations` (`vehicle_id`);