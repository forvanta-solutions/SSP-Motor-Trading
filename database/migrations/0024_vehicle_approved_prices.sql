CREATE TABLE `vehicle_approved_prices` (
	`id` text PRIMARY KEY NOT NULL,
	`vehicle_id` text NOT NULL,
	`vehicle_version` integer NOT NULL,
	`amount_minor` integer NOT NULL,
	`approved_by` text NOT NULL,
	`approved_at` integer NOT NULL,
	`reason` text NOT NULL,
	FOREIGN KEY (`vehicle_id`) REFERENCES `vehicles`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`approved_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "vehicle_approved_prices_valid_version" CHECK(
    typeof("vehicle_approved_prices"."vehicle_version") = 'integer' AND "vehicle_approved_prices"."vehicle_version" BETWEEN 1 AND 9007199254740991
  ),
	CONSTRAINT "vehicle_approved_prices_valid_amount" CHECK(
    typeof("vehicle_approved_prices"."amount_minor") = 'integer' AND "vehicle_approved_prices"."amount_minor" BETWEEN 1 AND 9007199254740991
  ),
	CONSTRAINT "vehicle_approved_prices_reason_required" CHECK(length(trim("vehicle_approved_prices"."reason")) > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `vehicle_approved_prices_vehicle_version_unique` ON `vehicle_approved_prices` (`vehicle_id`,`vehicle_version`);