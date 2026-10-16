CREATE TABLE `vehicle_price_proposals` (
	`id` text PRIMARY KEY NOT NULL,
	`vehicle_id` text NOT NULL,
	`vehicle_version` integer NOT NULL,
	`amount_minor` integer NOT NULL,
	`proposed_by` text NOT NULL,
	`proposed_at` integer NOT NULL,
	`reason` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`decided_by` text,
	`decided_at` integer,
	`decision_reason` text,
	`approved_price_id` text,
	FOREIGN KEY (`vehicle_id`) REFERENCES `vehicles`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`proposed_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`decided_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`approved_price_id`) REFERENCES `vehicle_approved_prices`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "vehicle_price_proposals_valid_version" CHECK(
    typeof("vehicle_price_proposals"."vehicle_version") = 'integer' AND "vehicle_price_proposals"."vehicle_version" BETWEEN 1 AND 9007199254740990
  ),
	CONSTRAINT "vehicle_price_proposals_valid_amount" CHECK(
    typeof("vehicle_price_proposals"."amount_minor") = 'integer' AND "vehicle_price_proposals"."amount_minor" BETWEEN 1 AND 9007199254740991
  ),
	CONSTRAINT "vehicle_price_proposals_reason_required" CHECK(length(trim("vehicle_price_proposals"."reason")) > 0),
	CONSTRAINT "vehicle_price_proposals_decision_complete" CHECK(
    (
      "vehicle_price_proposals"."status" = 'pending'
      AND "vehicle_price_proposals"."decided_by" IS NULL AND "vehicle_price_proposals"."decided_at" IS NULL
      AND "vehicle_price_proposals"."decision_reason" IS NULL AND "vehicle_price_proposals"."approved_price_id" IS NULL
    ) OR (
      "vehicle_price_proposals"."status" IN ('approved', 'rejected')
      AND "vehicle_price_proposals"."decided_by" IS NOT NULL AND "vehicle_price_proposals"."decided_at" IS NOT NULL
      AND "vehicle_price_proposals"."decision_reason" IS NOT NULL AND length(trim("vehicle_price_proposals"."decision_reason")) > 0
      AND ("vehicle_price_proposals"."status" = 'approved') = ("vehicle_price_proposals"."approved_price_id" IS NOT NULL)
    )
  )
);
--> statement-breakpoint
CREATE INDEX `vehicle_price_proposals_vehicle_time_idx` ON `vehicle_price_proposals` (`vehicle_id`,`proposed_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `vehicle_price_proposals_approved_price_unique` ON `vehicle_price_proposals` (`approved_price_id`);