CREATE TABLE `vehicles` (
	`id` text PRIMARY KEY NOT NULL,
	`reference` text NOT NULL,
	`branch_id` text NOT NULL,
	`make` text NOT NULL,
	`model` text NOT NULL,
	`grade` text,
	`chassis` text,
	`registration` text,
	FOREIGN KEY (`branch_id`) REFERENCES `branches`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "vehicles_make_model_required" CHECK(
    length(trim("vehicles"."make")) > 0 AND length(trim("vehicles"."model")) > 0
  ),
	CONSTRAINT "vehicles_chassis_nonblank" CHECK(
    "vehicles"."chassis" IS NULL OR length(trim("vehicles"."chassis")) > 0
  )
);
--> statement-breakpoint
CREATE UNIQUE INDEX `vehicles_reference_unique` ON `vehicles` (`reference`);--> statement-breakpoint
CREATE UNIQUE INDEX `vehicles_chassis_unique` ON `vehicles` (upper(trim("chassis")));--> statement-breakpoint
CREATE INDEX `vehicles_branch_idx` ON `vehicles` (`branch_id`);