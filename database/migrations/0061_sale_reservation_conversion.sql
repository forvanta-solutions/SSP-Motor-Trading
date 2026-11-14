ALTER TABLE `sales` ADD `reservation_id` text REFERENCES reservations(id);--> statement-breakpoint
CREATE UNIQUE INDEX `sales_reservation_unique` ON `sales` (`reservation_id`);