CREATE TABLE `vehicle_allocations` (
	`vehicle_id` text PRIMARY KEY NOT NULL,
	`owner_type` text NOT NULL,
	`owner_id` text NOT NULL,
	`acquired_at` integer NOT NULL,
	FOREIGN KEY (`vehicle_id`) REFERENCES `vehicles`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "vehicle_allocations_owner_type_valid" CHECK("vehicle_allocations"."owner_type" IN ('reservation', 'customer-import', 'sale')),
	CONSTRAINT "vehicle_allocations_owner_id_required" CHECK(length(trim("vehicle_allocations"."owner_id")) > 0)
);
