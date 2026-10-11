CREATE TABLE `business_audit_events` (
	`id` text PRIMARY KEY NOT NULL,
	`entity_type` text NOT NULL,
	`entity_id` text NOT NULL,
	`action` text NOT NULL,
	`actor_id` text NOT NULL,
	`occurred_at` integer NOT NULL,
	`reason` text,
	`previous_version` integer,
	`resulting_version` integer,
	FOREIGN KEY (`actor_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "business_audit_events_action_required" CHECK(length(trim("business_audit_events"."action")) > 0),
	CONSTRAINT "business_audit_events_entity_required" CHECK(
    length(trim("business_audit_events"."entity_type")) > 0 AND length(trim("business_audit_events"."entity_id")) > 0
  )
);
--> statement-breakpoint
CREATE INDEX `business_audit_events_entity_time_idx` ON `business_audit_events` (`entity_type`,`entity_id`,`occurred_at`);