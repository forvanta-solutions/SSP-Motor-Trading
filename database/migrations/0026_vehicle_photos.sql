CREATE TABLE `vehicle_photos` (
	`id` text PRIMARY KEY NOT NULL,
	`vehicle_id` text NOT NULL,
	`position` integer NOT NULL,
	`image_object_key` text NOT NULL,
	`thumbnail_object_key` text NOT NULL,
	FOREIGN KEY (`vehicle_id`) REFERENCES `vehicles`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "vehicle_photos_position_valid" CHECK(
    typeof("vehicle_photos"."position") = 'integer' AND "vehicle_photos"."position" BETWEEN 1 AND 10
  ),
	CONSTRAINT "vehicle_photos_object_keys_valid" CHECK(
    length(trim("vehicle_photos"."image_object_key")) > 0
    AND length(trim("vehicle_photos"."thumbnail_object_key")) > 0
    AND "vehicle_photos"."image_object_key" <> "vehicle_photos"."thumbnail_object_key"
  )
);
--> statement-breakpoint
CREATE UNIQUE INDEX `vehicle_photos_vehicle_position_unique` ON `vehicle_photos` (`vehicle_id`,`position`);